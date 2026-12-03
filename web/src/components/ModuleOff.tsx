import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useProject } from '../context';
import { findModule, useModules, type ModuleId } from '../modules';
import { projectPath } from '../nav';
import { Icon } from './people';
import { Empty } from './ui';

/** Calm empty state for a section whose module is turned off for this project (UI only: traffic still works). */
export function ModuleOff({ module, label: name }: { module?: ModuleId; label?: string }) {
  const { slug } = useProject();
  const label = name ?? (module && findModule(module)?.label) ?? module ?? 'This section';
  return (
    <div className="card">
      <Empty title={`${label} is turned off for this project`}>
        <p className="muted">Your app can still send to it; the data is kept.</p>
        <Link to={`${projectPath(slug, 'settings')}?tab=modules`} className="btn">
          <Icon name="settings" size={14} /> Turn on in Settings → Modules
        </Link>
      </Empty>
    </div>
  );
}

/** Renders the section when its module is on, otherwise ModuleOff. */
export function ModuleGuard({ module, children }: { module: ModuleId; children: ReactNode }) {
  return useModules().isOn(module) ? <>{children}</> : <ModuleOff module={module} />;
}
