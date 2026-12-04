/**
 * Project modules: which feature areas a project uses. Stored in `projects.settings.modules`; the UI hides modules
 * that are off (nav, pickers). Server traffic to a hidden module still works: this is a display choice, not a gate.
 *
 * - `settings.modules` absent (or PATCHed to null) = everything on, including modules added in later releases.
 * - `settings.modules = { on: [...] }` = a curated list: only those modules show; modules added later stay hidden.
 * - `gateways` absent = every payment gateway; present = only those (ids from PAYMENT_PRESET_IDS). Only kept while
 *   'payments' is in `on`: when payments is off, gateways is dropped on save. A list naming every gateway is stored
 *   as absent (so gateways added later show too), like the web picker does.
 *
 * Core sections (Overview, Users, Features, Traffic, Connect your app, Settings, Members) are always on and are not
 * modules. The web catalog (web/src/modules.ts) holds labels, icons, groups and presets for these ids.
 */
import { PAYMENT_PRESET_IDS, type PaymentPresetId } from '../payments/repo.js';
import { HttpError } from '../util.js';

/** Every module id, in catalog order. */
export const MODULE_IDS = [
  // Messaging
  'email',
  'sms',
  'whatsapp',
  'push',
  // Sign-in & security
  'login',
  'twofa',
  'nafath',
  // Payments
  'payments',
  // Compliance
  'einvoice',
  // APIs & data
  'storage',
  'mocks',
  'webhooks',
  'llm',
  // Automation
  'auto-replies',
  'scheduled',
  'storyboards',
  'runs',
  // AI tools
  'chat',
  'mcp-tester',
] as const;
export type ModuleId = (typeof MODULE_IDS)[number];

/** Payment gateway ids that `gateways` may list (the payment preset ids). */
export const GATEWAY_IDS: readonly PaymentPresetId[] = PAYMENT_PRESET_IDS;
export type GatewayId = PaymentPresetId;

/** Modules whose messages land in the inboxes (the Unassigned inbox shows when any of them is on). */
export const MESSAGING_MODULES: readonly ModuleId[] = ['email', 'sms', 'whatsapp'];

/** The stored shape of `settings.modules`. */
export interface ProjectModules {
  on: ModuleId[];
  gateways?: GatewayId[];
}

const isModuleId = (s: string): s is ModuleId => (MODULE_IDS as readonly string[]).includes(s);
const isGatewayId = (s: string): s is GatewayId => (GATEWAY_IDS as readonly string[]).includes(s);

function stringList(v: unknown, field: string): string[] {
  if (!Array.isArray(v) || v.some((x) => typeof x !== 'string')) throw new HttpError(400, `${field} must be an array of strings`);
  return v as string[];
}

/**
 * Validate and normalise a `settings.modules` value. null / undefined → null (meaning "everything on"; callers
 * remove the key). Ids are de-duplicated and put in catalog order; unknown keys are dropped; gateways are dropped
 * when 'payments' is not on, and a list naming every gateway is dropped (= every gateway). Unknown module or gateway
 * ids → 400, unless `lenient` (imports from a newer release), which drops them instead; when that leaves `on` empty
 * although the input named modules (all unknown), the result is null (everything) rather than an empty project.
 */
export function normalizeModules(value: unknown, opts: { lenient?: boolean } = {}): ProjectModules | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'object' || Array.isArray(value)) throw new HttpError(400, 'modules must be an object like { "on": ["email", "sms"] } or null');
  const v = value as Record<string, unknown>;
  const on = stringList(v.on, 'modules.on');
  const badModule = on.find((id) => !isModuleId(id));
  if (badModule !== undefined && !opts.lenient) throw new HttpError(400, `modules.on: unknown module "${badModule}" (known: ${MODULE_IDS.join(', ')})`);
  const out: ProjectModules = { on: MODULE_IDS.filter((id) => on.includes(id)) };
  if (opts.lenient && on.length > 0 && out.on.length === 0) return null;
  if (v.gateways !== undefined && v.gateways !== null) {
    const gateways = stringList(v.gateways, 'modules.gateways');
    const badGateway = gateways.find((id) => !isGatewayId(id));
    if (badGateway !== undefined && !opts.lenient) throw new HttpError(400, `modules.gateways: unknown gateway "${badGateway}" (known: ${GATEWAY_IDS.join(', ')})`);
    const kept = GATEWAY_IDS.filter((id) => gateways.includes(id));
    if (out.on.includes('payments') && kept.length < GATEWAY_IDS.length) out.gateways = kept;
  }
  return out;
}

type WithModules = { modules?: ProjectModules | null } | null | undefined;

/** Is the module shown for this project? No `modules` setting = everything on. */
export function isModuleOn(settings: WithModules, id: ModuleId): boolean {
  const m = settings?.modules;
  return !m || m.on.includes(id);
}

/** Is the payment gateway shown for this project? Needs 'payments' on; no `gateways` list = every gateway. */
export function isGatewayOn(settings: WithModules, gatewayId: string): boolean {
  if (!isModuleOn(settings, 'payments')) return false;
  const g = settings?.modules?.gateways;
  return !g || (g as string[]).includes(gatewayId);
}
