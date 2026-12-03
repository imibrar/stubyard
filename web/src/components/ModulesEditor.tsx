/**
 * Edit a project's modules: the picker with a Discard / Save bar, saved with a project PATCH. Used by Settings → Modules
 * and the quick-edit drawer (top bar, project cards, command palette).
 */
import { useState } from 'react';
import { api, type Project, type ProjectModules } from '../api';
import { useGate } from '../auth';
import { useProjectMaybe, useProjects } from '../context';
import { GATEWAYS, MODULE_IDS, MODULES } from '../modules';
import { ModulePicker, modulesOn, sameModules } from './ModulePicker';
import { Drawer, ErrorBox, useToast } from './ui';

/** "Hiding: Payments, SMS · Showing: Push" (plus gateway and Everything notes) between two values. */
export function changeSummary(from: ProjectModules | null, to: ProjectModules | null): string[] {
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

/** "6 of 19 modules", or "All modules" when the project has no module list. */
export function modulesCountLabel(value: ProjectModules | null | undefined): string {
  return value ? `${modulesOn(value).size} of ${MODULE_IDS.length} modules` : 'All modules';
}

type EditableProject = Pick<Project, 'slug' | 'name' | 'settings'>;

/**
 * Draft, dirty state and save for one project's modules. Saving PATCHes settings.modules, then reloads the project
 * list and, when it is the open project, the project itself (the nav follows).
 */
export function useModulesEditor(project: EditableProject, onSaved?: () => void) {
  const current = useProjectMaybe();
  const { reload: reloadProjects } = useProjects();
  const toast = useToast();
  const saved = project.settings?.modules ?? null;
  const gate = useGate(project.slug)('project.settings');
  const [draft, setDraft] = useState<ProjectModules | null>(saved);
  // A save elsewhere (e.g. the drawer while Settings → Modules is open) moves `saved`: an untouched draft follows it.
  const [base, setBase] = useState(saved);
  if (!sameModules(base, saved)) {
    setBase(saved);
    if (sameModules(draft, base)) setDraft(saved);
  }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dirty = !sameModules(draft, saved);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.patch(`/api/projects/${project.slug}`, { settings: { modules: draft } });
      toast('Modules saved');
      if (current?.slug === project.slug) current.reload();
      reloadProjects();
      onSaved?.();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return { saved, draft, setDraft, dirty, busy, error, save, discard: () => setDraft(saved), gate, readOnly: !!gate.disabled };
}

/**
 * Picker plus the summary bar (always shown) with Discard / Save. `alwaysShowBar` keeps the buttons with no edits (the
 * drawer); otherwise they appear only once the draft differs from what is saved. `confirmClose` swaps the buttons for
 * an inline "Discard changes?" while the drawer is being closed with edits.
 */
export function ModulesEditor({
  editor,
  alwaysShowBar = false,
  confirmClose,
}: {
  editor: ReturnType<typeof useModulesEditor>;
  alwaysShowBar?: boolean;
  confirmClose?: { onKeep: () => void; onDiscard: () => void };
}) {
  const { saved, draft, setDraft, dirty, busy, error, save, discard, gate, readOnly } = editor;
  const changes = dirty ? changeSummary(saved, draft) : [];
  return (
    <>
      <ErrorBox error={error} />
      <fieldset className="plain-fieldset" disabled={readOnly || busy}>
        <ModulePicker
          value={draft}
          onChange={setDraft}
          smsHint={dirty}
          footer={
            confirmClose ? (
              <>
                <span className="ms-change" role="alert">
                  <b>Discard changes?</b>
                </span>
                <button type="button" className="btn" onClick={confirmClose.onKeep} autoFocus>
                  Keep editing
                </button>
                <button type="button" className="btn danger" onClick={confirmClose.onDiscard}>
                  Discard
                </button>
              </>
            ) : (
              (alwaysShowBar || dirty) && (
                <>
                  {dirty && (
                    <span className="ms-change" aria-live="polite">
                      {changes.length > 0 && <b>{changes.join(' · ')}</b>}
                      <span>Hidden modules keep their data and still accept traffic.</span>
                    </span>
                  )}
                  <button type="button" className="btn" disabled={!dirty} onClick={discard}>
                    Discard
                  </button>
                  <button type="button" className="btn primary" disabled={!dirty} onClick={save} {...gate}>
                    {busy ? 'Saving…' : 'Save'}
                  </button>
                </>
              )
            )
          }
        />
      </fieldset>
    </>
  );
}

/**
 * Right-side drawer (full-screen sheet on phones) to change a project's modules from anywhere. Closing with unsaved
 * edits (Escape, backdrop, ✕) asks first in the footer; Escape again keeps editing.
 */
export function ModulesDrawer({ project, onClose }: { project: EditableProject; onClose: () => void }) {
  const editor = useModulesEditor(project, onClose);
  const [confirming, setConfirming] = useState(false);
  const requestClose = () => {
    if (!editor.dirty) onClose();
    else setConfirming((c) => !c);
  };
  return (
    <Drawer
      title={
        <div className="me-title">
          <strong>Modules</strong>
          <span className="muted small ellipsis">{project.name}</span>
        </div>
      }
      onClose={requestClose}
    >
      <div className="me-drawer">
        <p className="muted small me-intro">Choose the feature areas this project uses; the rest leave the navigation. Hidden modules keep their data and still accept traffic.</p>
        {editor.readOnly && <p className="muted small">{editor.gate.title}: the modules are read-only for you.</p>}
        <ModulesEditor editor={editor} alwaysShowBar confirmClose={confirming && editor.dirty ? { onKeep: () => setConfirming(false), onDiscard: onClose } : undefined} />
      </div>
    </Drawer>
  );
}

/** Pencil icon (same stroke style as people.tsx Icon). */
export function PencilIcon({ size = 14 }: { size?: number }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z" />
      <path d="m13.5 6.5 4 4" />
    </svg>
  );
}

/** Top-bar button: "6 of 19 modules" with a pencil; opens the modules drawer. */
export function ModulesButton({ modules, onClick }: { modules: ProjectModules | null | undefined; onClick: () => void }) {
  const label = modulesCountLabel(modules);
  return (
    <button type="button" className="modules-btn" onClick={onClick} title={`${label}: edit modules`} aria-label={`${label}. Edit modules`} aria-haspopup="dialog">
      <span className="modules-btn-label">{label}</span>
      <PencilIcon />
    </button>
  );
}
