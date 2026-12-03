import type { DB } from '../db/index.js';
import type { TimeOffsets } from '../clock/clock.js';
import { HttpError, SLUG_RE, newId, nowIso, parseJson, slugify, trimEnd } from '../util.js';
import { normalizeModules, type ProjectModules } from '../projects/modules.js';

export interface ProjectSettings {
  /** Regex (string) used to extract an OTP; first capture group (or whole match) is the code. */
  otpRegex?: string;
  /** Prefix used when generating test-user phone numbers, e.g. "+92300". */
  phonePrefix?: string;
  /** Email domain used when generating test users, default "<slug>.test". */
  emailDomain?: string;
  /** Password given to generated test users (shown in the UI for logging in to your app). Default "Password123!". */
  defaultPassword?: string;
  /** Roles offered when adding/generating users, in display order. */
  roles?: string[];
  /** Retention for messages/logs in days (phase 5). */
  retentionDays?: number;
  /** Phase 5: captured data (messages, emails, logs) older than this many days is removed automatically. */
  autoResetDays?: number;
  /** Duplicate-send warning window in seconds (phase 2). */
  duplicateWindowSeconds?: number;
  /** Content checks (message lint) switched off for this project, by check id (GET /api/lint/checks). */
  lintDisabled?: string[];
  /** Domains of the real (production) app: links to them in captured messages are flagged. */
  productionDomains?: string[];
  /** Per-feature clock offsets in ms (PUT /api/projects/:slug/time), e.g. { auth: 7200000 }. */
  timeOffsets?: TimeOffsets;
  /** Origins of the app under test (e.g. "http://localhost:3183"); the extension finds the project by them. */
  appOrigins?: string[];
  /** Walkthrough recordings: at most this many MB (compressed) per walkthrough, default 50; recording stops there. */
  recordingMaxMb?: number;
  /** Walkthrough recordings are deleted this many days after they ended (default 14; 0 keeps them). */
  recordingRetentionDays?: number;
  /**
   * Feature areas this project uses (projects/modules.ts). Absent = everything on. null is accepted on create and
   * PATCH to remove the key; it is never stored.
   */
  modules?: ProjectModules | null;
}

/** Validate settings.modules in place: null removes the key, anything else is normalised (400 on unknown ids). */
function applyModules(settings: ProjectSettings): void {
  if (!('modules' in settings)) return;
  const m = normalizeModules(settings.modules);
  if (m) settings.modules = m;
  else delete settings.modules;
}

export interface Project {
  id: string;
  slug: string;
  name: string;
  description: string;
  settings: ProjectSettings;
  createdAt: string;
  updatedAt: string;
}

interface ProjectRow {
  id: string;
  slug: string;
  name: string;
  description: string;
  settings: string;
  created_at: string;
  updated_at: string;
}

function toProject(r: ProjectRow): Project {
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    description: r.description,
    settings: parseJson<ProjectSettings>(r.settings, {}),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

/**
 * "HTTP://LocalHost:3183/" → "http://localhost:3183" (lower-case, no trailing slash), de-duplicated. Each entry must
 * then be exactly an origin (no path, query or default port), else 400.
 */
export function normalizeAppOrigins(list: string[]): string[] {
  const out: string[] = [];
  list.forEach((raw, i) => {
    const o = trimEnd(raw.trim().toLowerCase(), '/');
    let ok = false;
    try {
      ok = /^https?:$/.test(new URL(o).protocol) && new URL(o).origin === o;
    } catch {
      ok = false;
    }
    if (!ok) throw new HttpError(400, `appOrigins[${i}] must be an origin like http://localhost:3183`);
    if (!out.includes(o)) out.push(o);
  });
  return out;
}

export class ProjectRepo {
  constructor(private db: DB) {}

  list(): Project[] {
    return (this.db.prepare('SELECT * FROM projects ORDER BY name COLLATE NOCASE').all() as ProjectRow[]).map(toProject);
  }

  get(id: string): Project | null {
    const r = this.db.prepare('SELECT * FROM projects WHERE id = ?').get(id) as ProjectRow | undefined;
    return r ? toProject(r) : null;
  }

  getBySlug(slug: string): Project | null {
    const r = this.db.prepare('SELECT * FROM projects WHERE slug = ?').get(slug) as ProjectRow | undefined;
    return r ? toProject(r) : null;
  }

  require(slug: string): Project {
    const p = this.getBySlug(slug);
    if (!p) throw new HttpError(404, `Project "${slug}" not found`);
    return p;
  }

  create(input: { name: string; slug?: string; description?: string; settings?: ProjectSettings }): Project {
    const name = (input.name ?? '').trim();
    if (!name) throw new HttpError(400, 'Project name is required');
    const slug = (input.slug ?? slugify(name)).trim();
    if (!SLUG_RE.test(slug)) {
      throw new HttpError(400, 'Slug must be lowercase letters, digits and dashes (max 48 chars)');
    }
    if (this.getBySlug(slug)) throw new HttpError(409, `A project with slug "${slug}" already exists`);
    if (input.settings != null && (typeof input.settings !== 'object' || Array.isArray(input.settings))) throw new HttpError(400, 'settings must be an object');
    const settings = { ...(input.settings ?? {}) };
    applyModules(settings);
    const now = nowIso();
    const id = newId();
    this.db
      .prepare('INSERT INTO projects (id, slug, name, description, settings, created_at, updated_at) VALUES (?,?,?,?,?,?,?)')
      .run(id, slug, name, input.description ?? '', JSON.stringify(settings), now, now);
    return this.get(id)!;
  }

  update(slug: string, patch: { name?: string; description?: string; settings?: ProjectSettings }): Project {
    const p = this.require(slug);
    const name = patch.name !== undefined ? patch.name.trim() : p.name;
    if (!name) throw new HttpError(400, 'Project name cannot be empty');
    const settings = patch.settings !== undefined ? { ...p.settings, ...patch.settings } : p.settings;
    if (Object.prototype.hasOwnProperty.call(patch.settings ?? {}, 'modules')) applyModules(settings); // only a PATCH that sends modules re-checks it
    if (settings.otpRegex) {
      try {
        new RegExp(settings.otpRegex);
      } catch {
        throw new HttpError(400, 'otpRegex is not a valid regular expression');
      }
    }
    for (const k of ['lintDisabled', 'productionDomains', 'roles', 'appOrigins'] as const) {
      const v = settings[k];
      if (v !== undefined && (!Array.isArray(v) || v.some((x) => typeof x !== 'string'))) throw new HttpError(400, `${k} must be an array of strings`);
    }
    if (settings.appOrigins) settings.appOrigins = normalizeAppOrigins(settings.appOrigins);
    this.db
      .prepare('UPDATE projects SET name = ?, description = ?, settings = ?, updated_at = ? WHERE id = ?')
      .run(name, patch.description ?? p.description, JSON.stringify(settings), nowIso(), p.id);
    return this.get(p.id)!;
  }

  delete(slug: string): Project {
    const p = this.require(slug);
    this.db.prepare('DELETE FROM projects WHERE id = ?').run(p.id);
    return p;
  }
}
