/** Settings → Modules: pick the project's modules, review what changes, save. */
import type { JSX } from 'react';
import { useProject } from '../context';
import { ModulesEditor, useModulesEditor } from './ModulesEditor';

export function ModulesSettings(): JSX.Element {
  const { project } = useProject().overview;
  const editor = useModulesEditor(project);

  return (
    <div className="card card-pad">
      <div className="ms-head">
        <h2>Modules</h2>
        <p className="muted small">Choose the feature areas this project uses; the rest leave the navigation. Hidden modules keep their data and still accept traffic.</p>
        {editor.readOnly && <p className="muted small">{editor.gate.title}: the modules are read-only for you.</p>}
      </div>
      <ModulesEditor editor={editor} />
    </div>
  );
}
