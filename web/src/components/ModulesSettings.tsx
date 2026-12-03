/** Settings → Modules: pick the project's modules, review what changes, save. */
import { useState, type JSX } from 'react';
import { api, type ProjectModules } from '../api';
import { useGate } from '../auth';
import { useProject, useProjects } from '../context';
import { GATEWAYS, MODULES } from '../modules';
import { ModulePicker, modulesOn, sameModules } from './ModulePicker';
import { ErrorBox, useToast } from './ui';

/** "Hiding: Payments, SMS · Showing: Push" (plus gateway and Everything notes) between two values. */
function changeSummary(from: ProjectModules | null, to: ProjectModules | null): string[] {
  const a = modulesOn(from);
  const b = modulesOn(to);
  const hiding = MODULES.filter((m) => a.has(m.id) && !b.has(m.id)).map((m) => m.label);
  const showing = MODULES.filter((m) => !a.has(m.id) && b.has(m.id)).map((m) => m.label);
  const parts: string[] = [];
  if (hiding.length) parts.push(`Hiding: ${hiding.join(', ')}`);
  if (showing.length) parts.push(`Showing: ${showing.join(', ')}`);
  if (b.has('payments')) {
    const ga = a.has('payments') ? (from?.gateways?.length ?? GATEWAYS.length) : 0;
    const gb = to?.gateways?.length ?? GATEWAYS.length;
    const sameList = a.has('payments') && JSON.stringify(from?.gateways ?? null) === JSON.stringify(to?.gateways ?? null);
    if (!sameList && a.has('payments')) parts.push(`Gateways: ${ga} → ${gb} of ${GATEWAYS.length}`);
  }
  if (!to && from) parts.push('New modules will appear automatically');
  if (to && !from) parts.push('Modules added later stay hidden');
  return parts;
}

export function ModulesSettings(): JSX.Element {
  const { overview, reload } = useProject();
  const { reload: reloadProjects } = useProjects();
  const { project } = overview;
  const saved = project.settings.modules ?? null;
  const toast = useToast();
  const gate = useGate(project.slug)('project.settings');
  const readOnly = !!gate.disabled;
  const [draft, setDraft] = useState<ProjectModules | null>(saved);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dirty = !sameModules(draft, saved);
  const changes = dirty ? changeSummary(saved, draft) : [];

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.patch(`/api/projects/${project.slug}`, { settings: { modules: draft } });
      toast('Modules saved');
      reload();
      reloadProjects();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card card-pad">
      <div className="ms-head">
        <h2>Modules</h2>
        <p className="muted small">Choose the feature areas this project uses; the rest leave the navigation. Hidden modules keep their data and still accept traffic.</p>
        {readOnly && <p className="muted small">{gate.title}: the modules are read-only for you.</p>}
      </div>
      <ErrorBox error={error} />
      <fieldset className="plain-fieldset" disabled={readOnly || busy}>
        <ModulePicker
          value={draft}
          onChange={setDraft}
          footer={
            <>
              {dirty && (
                <span className="ms-change" aria-live="polite">
                  {changes.length > 0 && <b>{changes.join(' · ')}</b>}
                  <span>Hidden modules keep their data and still accept traffic.</span>
                </span>
              )}
              <button type="button" className="btn" disabled={!dirty} onClick={() => setDraft(saved)}>
                Discard
              </button>
              <button type="button" className="btn primary" disabled={!dirty} onClick={save} {...gate}>
                {busy ? 'Saving…' : 'Save'}
              </button>
            </>
          }
        />
      </fieldset>
    </div>
  );
}
