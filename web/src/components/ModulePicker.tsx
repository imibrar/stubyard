/**
 * Module picker: presets, per-group toggle cards and (when Payments is on) a gateway panel. Used by the create-project
 * flow and Settings → Modules. The value is settings.modules: null = Everything (later modules appear on their own);
 * { on, gateways? } = a curated list, gateways absent = every gateway.
 */
import { useId, useMemo, useRef, useState, type ReactNode } from 'react';
import type { ProjectModules } from '../api';
import {
  GATEWAY_REGION_LABELS,
  GATEWAYS,
  MODULE_GROUPS,
  MODULE_IDS,
  MODULE_PRESETS,
  MODULES,
  type GatewayRegion,
  type ModuleDef,
  type ModuleId,
} from '../modules';
import type { PaymentPresetId } from '../paymentsApi';
import { Icon } from './people';
import '../styles/modules.css';

const ALL_GATEWAYS = GATEWAYS.map((g) => g.id);
const REGION_FILTERS: { id: GatewayRegion | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'saudi-gcc', label: 'Saudi & GCC' },
  { id: 'pakistan', label: 'Pakistan' },
  { id: 'global', label: 'Global' },
  { id: 'bnpl', label: 'Buy now pay later' },
];
const CORE_LABEL = 'Always included: Overview, Users, Features, Traffic, Connect your app, Settings';

// ---------------- helpers (shared with the create flow and Settings → Modules) ----------------

/** The modules that are on for a value (every module for Everything). */
export function modulesOn(value: ProjectModules | null): Set<ModuleId> {
  return new Set(value ? MODULE_IDS.filter((id) => value.on.includes(id)) : MODULE_IDS);
}

/** Canonical form: catalog order, gateways only with Payments on, a full gateway list stored as absent. */
export function normalizeModules(value: ProjectModules | null): ProjectModules | null {
  if (!value) return null;
  const on = MODULE_IDS.filter((id) => value.on.includes(id));
  const out: ProjectModules = { on };
  if (on.includes('payments') && value.gateways) {
    const gateways = ALL_GATEWAYS.filter((id) => value.gateways!.includes(id));
    if (gateways.length < ALL_GATEWAYS.length) out.gateways = gateways;
  }
  return out;
}

export function sameModules(a: ProjectModules | null, b: ProjectModules | null): boolean {
  return JSON.stringify(normalizeModules(a)) === JSON.stringify(normalizeModules(b));
}

/** The preset id the value matches, or 'custom'. */
export function matchPreset(value: ProjectModules | null): string {
  return MODULE_PRESETS.find((p) => sameModules(p.modules, value))?.id ?? 'custom';
}

/** "6 modules · 3 of 14 gateways", or the Everything line. */
export function modulesSummary(value: ProjectModules | null): string {
  if (!value) return 'Everything — new features appear automatically';
  const on = modulesOn(value);
  const n = `${on.size} ${on.size === 1 ? 'module' : 'modules'}`;
  if (!on.has('payments')) return n;
  const g = value.gateways;
  return `${n} · ${g ? `${g.length} of ${ALL_GATEWAYS.length}` : `all ${ALL_GATEWAYS.length}`} gateways`;
}

/** Twofa codes over SMS need the SMS module. */
export const needsSmsHint = (value: ProjectModules | null) => {
  const on = modulesOn(value);
  return on.has('twofa') && !on.has('sms');
};

// ---------------- component ----------------

export function ModulePicker({
  value,
  onChange,
  stickySummary = true,
  footer,
}: {
  value: ProjectModules | null;
  onChange: (v: ProjectModules | null) => void;
  /** Show the summary bar stuck to the bottom of the picker (off when the host shows modulesSummary itself). */
  stickySummary?: boolean;
  /** Extra content on the right of the summary bar (e.g. a Save button). */
  footer?: ReactNode;
}) {
  const on = useMemo(() => modulesOn(value), [value]);
  const preset = matchPreset(value);
  const activePreset = MODULE_PRESETS.find((p) => p.id === preset);
  // The gateway list survives switching Payments off and on again.
  const lastGateways = useRef<PaymentPresetId[] | undefined>(value?.gateways);
  if (value?.gateways) lastGateways.current = value.gateways;

  const emit = (nextOn: Set<ModuleId>, gateways?: PaymentPresetId[]) =>
    onChange(normalizeModules({ on: MODULE_IDS.filter((id) => nextOn.has(id)), gateways }));
  const currentGateways = () => (value ? value.gateways : undefined);

  const toggle = (id: ModuleId) => {
    const next = new Set(on);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    emit(next, id === 'payments' && next.has(id) ? lastGateways.current : currentGateways());
  };
  const setGroup = (ids: ModuleId[], to: boolean) => {
    const next = new Set(on);
    for (const id of ids) {
      if (to) next.add(id);
      else next.delete(id);
    }
    emit(next, !on.has('payments') && next.has('payments') ? lastGateways.current : currentGateways());
  };
  const setGateways = (gateways: PaymentPresetId[]) => {
    lastGateways.current = gateways.length < ALL_GATEWAYS.length ? gateways : undefined;
    emit(on, gateways);
  };

  return (
    <div className="mp">
      <div className="mp-presets-wrap">
        <div className="mp-presets" role="group" aria-label="Presets">
          {MODULE_PRESETS.map((p) => (
            <button key={p.id} type="button" className={`mp-preset ${preset === p.id ? 'active' : ''}`} aria-pressed={preset === p.id} title={p.description} onClick={() => onChange(p.modules)}>
              {p.id === 'everything' && <Icon name="sparkle" size={13} />}
              {p.label}
            </button>
          ))}
        </div>
        <p className="mp-preset-note">
          {!activePreset && (
            <span className="mp-custom-badge">
              <Icon name="sliders" size={12} />
              Custom selection
            </span>
          )}
          {activePreset ? activePreset.description : 'Your own selection. Pick a preset to start over.'}
        </p>
      </div>

      <p className="mp-core">
        <Icon name="check" size={13} />
        {CORE_LABEL}
      </p>

      {MODULE_GROUPS.map((g) => {
        const mods = MODULES.filter((m) => m.group === g.id);
        const n = mods.filter((m) => on.has(m.id)).length;
        const all = n === mods.length;
        return (
          <section key={g.id} className="mp-group" data-group={g.id} aria-labelledby={`mp-g-${g.id}`}>
            <div className="mp-group-head">
              <h3 id={`mp-g-${g.id}`}>{g.label}</h3>
              <span className="mp-count">
                {n} of {mods.length}
              </span>
              <button type="button" className="btn xs ghost mp-all" onClick={() => setGroup(mods.map((m) => m.id), !all)}>
                {all ? 'None' : 'All'}
                <span className="sr-only"> {g.label} modules</span>
              </button>
            </div>
            <div className="mp-grid">
              {mods.map((m) => {
                const checked = on.has(m.id);
                return (
                  <label key={m.id} className={`mp-card ${checked ? 'on' : ''}`}>
                    <input type="checkbox" className="mp-input" checked={checked} onChange={() => toggle(m.id)} />
                    <span className="mp-icon" aria-hidden>
                      <Icon name={m.icon} size={18} />
                    </span>
                    <span className="mp-text">
                      <span className="mp-name">{m.label}</span>
                      <span className="mp-desc">{m.description}</span>
                    </span>
                    <span className="mp-check" aria-hidden>
                      <Icon name="check" size={12} />
                    </span>
                  </label>
                );
              })}
            </div>
            {g.id === 'payments' && on.has('payments') && <GatewayPanel value={value?.gateways} onChange={setGateways} />}
          </section>
        );
      })}

      {stickySummary && (
        <div className="mp-summary">
          <div className="mp-summary-text">
            <strong role="status" aria-live="polite">
              {modulesSummary(value)}
            </strong>
            <SmsHint value={value} onAdd={() => toggle('sms')} />
          </div>
          {footer && <div className="mp-summary-actions">{footer}</div>}
        </div>
      )}
    </div>
  );
}

/** "SMS codes (Verify) need SMS" when twofa is on without sms; `onAdd` adds an "Add SMS" button. */
export function SmsHint({ value, onAdd }: { value: ProjectModules | null; onAdd?: () => void }) {
  if (!needsSmsHint(value)) return null;
  return (
    <span className="mp-hint">
      <Icon name="info" size={13} />
      SMS codes (Verify) need SMS
      {onAdd && (
        <button type="button" className="btn xs ghost" onClick={onAdd}>
          Add SMS
        </button>
      )}
    </span>
  );
}

function GatewayPanel({ value, onChange }: { value: PaymentPresetId[] | undefined; onChange: (v: PaymentPresetId[]) => void }) {
  const [query, setQuery] = useState('');
  const [region, setRegion] = useState<GatewayRegion | 'all'>('all');
  const searchId = useId();
  const selected = new Set<string>(value ?? ALL_GATEWAYS);
  const q = query.trim().toLowerCase();
  const shown = GATEWAYS.filter(
    (g) => (region === 'all' || g.region === region) && (!q || g.name.toLowerCase().includes(q) || GATEWAY_REGION_LABELS[g.region].toLowerCase().includes(q) || g.id.includes(q)),
  );
  const allShownOn = shown.length > 0 && shown.every((g) => selected.has(g.id));
  const set = (ids: Set<string>) => onChange(ALL_GATEWAYS.filter((id) => ids.has(id)));
  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    set(next);
  };
  const setShown = (to: boolean) => {
    const next = new Set(selected);
    for (const g of shown) {
      if (to) next.add(g.id);
      else next.delete(g.id);
    }
    set(next);
  };

  return (
    <div className="mp-gw" aria-label="Payment gateways" role="group">
      <div className="mp-gw-head">
        <div>
          <h4>Payment gateways</h4>
          <p className="mp-gw-sub">
            {value ? `${selected.size} of ${ALL_GATEWAYS.length} shown in this project` : `All ${ALL_GATEWAYS.length} gateways, including ones added later`}
          </p>
        </div>
        <label className="mp-gw-search" htmlFor={searchId}>
          <Icon name="search" size={14} />
          <input id={searchId} type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name or region" aria-label="Search gateways" />
        </label>
      </div>
      <div className="mp-gw-bar">
        <div className="chips mp-gw-regions" role="group" aria-label="Region">
          {REGION_FILTERS.map((r) => (
            <button key={r.id} type="button" className={`chip ${region === r.id ? 'active' : ''}`} aria-pressed={region === r.id} onClick={() => setRegion(r.id)}>
              {r.label}
              <span className="n">{r.id === 'all' ? GATEWAYS.length : GATEWAYS.filter((g) => g.region === r.id).length}</span>
            </button>
          ))}
        </div>
        <div className="mp-gw-actions">
          <button type="button" className="btn xs" disabled={allShownOn} onClick={() => setShown(true)}>
            Select all shown
          </button>
          <button type="button" className="btn xs ghost" disabled={!shown.some((g) => selected.has(g.id))} onClick={() => setShown(false)}>
            Clear
          </button>
        </div>
      </div>
      {shown.length === 0 ? (
        <p className="mp-gw-empty">No gateway matches “{query}”.</p>
      ) : (
        <div className="mp-gw-grid">
          {shown.map((g) => {
            const on = selected.has(g.id);
            return (
              <button key={g.id} type="button" className={`mp-tile ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => toggle(g.id)} title={`${g.name} (${GATEWAY_REGION_LABELS[g.region]})`}>
                <span className="mp-mono" data-hue={hueOf(g.id)} aria-hidden>
                  {g.name.slice(0, 1)}
                </span>
                <span className="mp-tile-text">
                  <span className="mp-tile-name">{g.name}</span>
                  <span className="mp-region" data-region={g.region}>
                    {GATEWAY_REGION_LABELS[g.region]}
                  </span>
                </span>
                <span className="mp-check" aria-hidden>
                  <Icon name="check" size={11} />
                </span>
              </button>
            );
          })}
        </div>
      )}
      {value && value.length === 0 && <p className="mp-hint warn">No gateway selected: the Payments pages will be empty.</p>}
    </div>
  );
}

/** A stable colour slot (0-5) for a gateway monogram. */
function hueOf(id: string): number {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % 6;
}

/** Up to `max` labels of the modules that are on (catalog order) and how many more there are. */
export function moduleChips(value: ProjectModules, max = 4): { shown: ModuleDef[]; more: number } {
  const mods = MODULES.filter((m) => value.on.includes(m.id));
  return { shown: mods.slice(0, max), more: Math.max(0, mods.length - max) };
}
