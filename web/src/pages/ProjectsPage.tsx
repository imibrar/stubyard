import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, type Project, type ProjectModules } from '../api';
import { matchPreset, ModulePicker, moduleChips, modulesOn, modulesSummary, SmsHint } from '../components/ModulePicker';
import { ModulesDrawer, PencilIcon } from '../components/ModulesEditor';
import { MODULE_IDS, MODULE_PRESETS } from '../modules';
import { configuredProviderTotal } from '../nav';
import { DEFAULT_ROLES, Icon, RoleCountsEditor, type RoleCount } from '../components/people';
import { Empty, ErrorBox, Modal, timeAgo } from '../components/ui';
import { useProjects } from '../context';
import { useAuth, useCan } from '../auth';

export const DEFAULT_ROLE_COUNTS: RoleCount[] = [
  { role: 'admin', count: 1 },
  { role: 'sales', count: 1 },
  { role: 'support', count: 1 },
  { role: 'customer', count: 7 },
];

export default function ProjectsPage() {
  const { projects, reload, error } = useProjects();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const can = useCan();
  const canCreate = can('instance.admin');
  const teams = useAuth().mode === 'teams';
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Projects</h1>
          <p>Each project is a full test workspace for one app: test users, email, SMS, WhatsApp, webhooks and mocks.</p>
        </div>
        {canCreate && (
          <button className="btn primary" onClick={() => setCreating(true)}>
            <Icon name="plus" size={14} /> New project
          </button>
        )}
      </div>
      <ErrorBox error={error} />
      {projects && projects.length === 0 && (
        <div className="card">
          {canCreate ? (
            <Empty title="No projects yet">
              <p>Create a project for each app you test, e.g. Hyper, Mkhdoom or Fleet.</p>
              <button className="btn primary" onClick={() => setCreating(true)}>
                Create your first project
              </button>
            </Empty>
          ) : (
            <Empty title={teams ? 'No projects for you yet' : 'No projects yet'}>
              <p>{teams ? 'You are not a member of any project yet. Ask a project admin or an instance admin to add you.' : 'Only an instance admin can create projects.'}</p>
            </Empty>
          )}
        </div>
      )}
      {projects && projects.length > 0 && (
        <div className="project-grid">
          {projects.map((p) => (
            <div key={p.id} className="project-card-wrap">
              <Link to={`/p/${p.slug}`} className="card project-card">
                <div className="project-card-head">
                  <span className="project-mark" aria-hidden>
                    {p.name.slice(0, 1).toUpperCase()}
                  </span>
                  <div className="grow">
                    <h2 className="ellipsis">{p.name}</h2>
                    <div className="row nowrap small">
                      <code>{p.slug}</code>
                      <span className="faint ellipsis">updated {timeAgo(p.updatedAt)}</span>
                    </div>
                  </div>
                  {!!p.stats?.unread && (
                    <span className="badge accent" title={`${p.stats.unread} unread messages`}>
                      {p.stats.unread} unread
                    </span>
                  )}
                </div>
                <p className="project-desc">{p.description || <span className="faint">No description</span>}</p>
                {p.settings?.modules && <ProjectModuleChips modules={p.settings.modules} />}
                <dl className="project-stats">
                  <div>
                    <dt>Users</dt>
                    <dd>{p.stats?.users ?? 0}</dd>
                  </div>
                  <div>
                    <dt>Providers</dt>
                    {/* Same rule as the project home: visible categories, the always-on LLM APIs left out. */}
                    <dd>{configuredProviderTotal(p.settings, p.providerCounts) ?? p.stats?.providers ?? 0}</dd>
                  </div>
                  <div>
                    <dt>Messages</dt>
                    <dd>{p.stats?.messages ?? 0}</dd>
                  </div>
                </dl>
              </Link>
              {can('project.settings', p.slug) && (
                <button type="button" className="btn sm ghost project-card-edit" onClick={() => setEditing(p)} title="Edit modules…" aria-label={`Edit modules of ${p.name}`} aria-haspopup="dialog">
                  <PencilIcon />
                </button>
              )}
            </div>
          ))}
          {canCreate && (
            <button type="button" className="project-card project-new" onClick={() => setCreating(true)}>
              <span className="project-new-icon" aria-hidden>
                <Icon name="plus" size={20} />
              </span>
              <span className="project-new-title">New project</span>
              <span className="faint small">A workspace for one app: users, inboxes, providers</span>
            </button>
          )}
        </div>
      )}
      {creating && <NewProjectModal onClose={() => setCreating(false)} onCreated={reload} />}
      {editing && <ModulesDrawer project={editing} onClose={() => setEditing(null)} />}
    </>
  );
}

/** Up to 4 module chips and "+n" for a project with a curated module list. */
function ProjectModuleChips({ modules }: { modules: ProjectModules }) {
  const { shown, more } = moduleChips(modules);
  const label = modulesSummary(modules);
  if (shown.length === 0) {
    return (
      <ul className="project-modules" aria-label="Modules">
        <li className="project-module more">Core sections only</li>
      </ul>
    );
  }
  return (
    <ul className="project-modules" aria-label={`Modules: ${label}`} title={label}>
      {shown.map((m) => (
        <li key={m.id} className="project-module">
          <Icon name={m.icon} size={11} />
          {m.label}
        </li>
      ))}
      {more > 0 && <li className="project-module more">+{more}</li>}
    </ul>
  );
}

function NewProjectModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const nav = useNavigate();
  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [generate, setGenerate] = useState(true);
  const [roles, setRoles] = useState<RoleCount[]>(DEFAULT_ROLE_COUNTS);
  // null = Everything (the default; nothing is sent).
  const [modules, setModulesRaw] = useState<ProjectModules | null>({ on: ['email', 'twofa'] }); // new projects start small: Email + 2FA
  // The SMS hint waits until the user changes the default selection.
  const [touched, setTouched] = useState(false);
  const setModules = (v: ProjectModules | null) => (setModulesRaw(v), setTouched(true));
  const presetId = matchPreset(modules);
  const presetName = MODULE_PRESETS.find((p) => p.id === presetId)?.label ?? 'Custom';
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const autoSlug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const canCreate = !!name.trim() && !busy;

  const submit = async () => {
    if (!canCreate) return;
    setBusy(true);
    setError(null);
    try {
      const p = await api.post<Project>('/api/projects', {
        name,
        slug: slug || undefined,
        settings: { roles: roles.map((r) => r.role).filter(Boolean), ...(modules ? { modules } : {}) },
        generateUsers: generate ? { roles: roles.filter((r) => r.role && r.count > 0) } : undefined,
      });
      onCreated();
      onClose();
      nav(`/p/${p.slug}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const steps = [
    { n: 1 as const, label: 'Details' },
    { n: 2 as const, label: 'Modules' },
  ];

  return (
    <Modal
      title="New project"
      wide={step === 2}
      onClose={onClose}
      footer={
        <>
          <div className="np-foot-summary" aria-live="polite">
            {step === 2 && (
              <>
                <strong>{modulesSummary(modules)}</strong>
                {touched && <SmsHint value={modules} />}
              </>
            )}
          </div>
          {step === 1 ? (
            <button className="btn" onClick={onClose}>
              Cancel
            </button>
          ) : (
            <button className="btn" onClick={() => setStep(1)}>
              Back
            </button>
          )}
          <button className="btn primary" disabled={!canCreate} onClick={submit} title={!name.trim() ? 'Give the project a name first' : undefined}>
            Create project
          </button>
        </>
      }
    >
      <div className="np-body" data-step={step}>
        <ol className="np-steps" aria-label="Steps">
          {steps.map((s) => (
            <li key={s.n}>
              <button type="button" className={`np-step ${s.n < step ? 'done' : ''}`} aria-current={s.n === step ? 'step' : undefined} onClick={() => setStep(s.n)}>
                <span className="np-step-n">{s.n < step ? <Icon name="check" size={11} /> : s.n}</span>
                {s.label}
              </button>
            </li>
          ))}
        </ol>
        <ErrorBox error={error} />
        {step === 1 ? (
          <form className="form" onSubmit={(e) => (e.preventDefault(), void submit())}>
            <div className="form form-2">
              <label className="field">
                Name
                <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Hyper" />
              </label>
              <label className="field">
                Slug <span className="hint">URLs and SMTP username</span>
                <input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder={autoSlug || 'hyper'} />
              </label>
            </div>
            <label className="row">
              <input type="checkbox" checked={generate} onChange={(e) => setGenerate(e.target.checked)} /> Generate test users
            </label>
            {generate && <RoleCountsEditor value={roles} onChange={setRoles} suggestions={DEFAULT_ROLES} />}
            <div className="np-modules-line">
              <Icon name="sliders" size={14} />
              <span className="grow">
                Modules: <strong>{presetName}</strong> · {modulesOn(modules).size} of {MODULE_IDS.length}
              </span>
              <button type="button" className="btn xs" onClick={() => setStep(2)} aria-label={`Change modules (${presetName})`}>
                Change
              </button>
            </div>
            <button type="submit" hidden />
          </form>
        ) : (
          <ModulePicker value={modules} onChange={setModules} stickySummary={false} />
        )}
      </div>
    </Modal>
  );
}
