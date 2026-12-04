import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Page } from './ProjectPage';
import { qs, type Channel, type Message, type Overview, type TestUser } from '../api';
import { Avatar, Icon, RoleBadge, knownRoles, roleStyle } from '../components/people';
import { CopyLoginMenu, GenerateModal, KeptBadge, PinStar, UserModal } from '../components/users';
import { CHANNEL_LABEL, ChannelIcon, Empty, timeAgo, useCopy, useTick } from '../components/ui';
import { useProject } from '../context';
import { useGate } from '../auth';
import { useDebounced, useFetch, useHubEvents, useNewAction } from '../hooks';
import { LintCounter } from '../components/Lint';
import { StatTile, StatTiles } from '../components/layout';
import { anyMessagingOn, navItemOn, providerCategoryOn, useModules, type ModuleId } from '../modules';
import { channelNames, enabledChannels } from '../channelCopy';
import { PROVIDER_TABS, configuredProviderCounts, configuredProviderTotal, visibleChannelProviders } from '../nav';

const CHANNELS: Channel[] = ['email', 'sms', 'whatsapp'];
export const unread = (u: TestUser) => (u.inbox ? u.inbox.email.unread + u.inbox.sms.unread + u.inbox.whatsapp.unread : 0);

/**
 * /p/:slug/users — the test users: latest codes of the pinned users, role filter chips, the users table, and the
 * Generate users / Add user actions. The project overview (/p/:slug) is ProjectOverview.
 */
export default function UsersPage() {
  useTick(15_000);
  const { slug, overview } = useProject();
  const { users } = overview;
  const [editing, setEditing] = useState<TestUser | 'new' | null>(null);
  const [generating, setGenerating] = useState(false);
  // Teams mode: adding or generating test users needs walkthroughs.run (a viewer or designer gets 403).
  const usersGate = useGate(slug)('walkthroughs.run');
  const channels = enabledChannels(useModules().isOn);
  useNewAction(usersGate.disabled ? {} : { user: () => setEditing('new'), generate: () => setGenerating(true) });
  const pinned = users.filter((u) => u.pinned > 0).sort((a, b) => a.pinned - b.pinned);

  return (
    <Page
      title="Users"
      description={
        channels.length
          ? `Test users with real inboxes for ${channelNames(channels)}. Pin a user to keep their latest code on top (press 1–9 to open one).`
          : 'Test users and their sign-in details. Pin a user to keep them on top (press 1–9 to open one).'
      }
      primary={
        <button className="btn primary" onClick={() => setEditing('new')} {...usersGate}>
          <Icon name="plus" size={14} /> Add user
        </button>
      }
      secondary={[
        <button key="gen" className="btn" onClick={() => setGenerating(true)} {...usersGate}>
          Generate users
        </button>,
      ]}
    >
      {users.length === 0 ? (
        <div className="card">
          <Empty title="No test users yet">
            <p>Generate a set of users per role (admin, sales, support, customers…) or add one by hand.</p>
            <button className="btn primary" onClick={() => setGenerating(true)} {...usersGate}>
              Generate test users
            </button>
          </Empty>
        </div>
      ) : (
        <div className="users-page">
          {pinned.length > 0 && (
            <section className="card codes-card" aria-labelledby="codes-h">
              <div className="card-head">
                <h2 id="codes-h">Latest codes</h2>
                <span className="faint small codes-hint">Press 1–9 anywhere to open a pinned user</span>
              </div>
              <div className="codes-grid">
                {pinned.map((u, i) => (
                  <PinnedCard key={u.id} user={u} index={i} />
                ))}
              </div>
            </section>
          )}
          <UsersTable onEdit={setEditing} />
        </div>
      )}
      {editing && <UserModal user={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {generating && <GenerateModal onClose={() => setGenerating(false)} />}
    </Page>
  );
}

export function PinnedCard({ user: u, index }: { user: TestUser; index: number }) {
  const { slug } = useProject();
  const nav = useNavigate();
  const copy = useCopy();
  const { isOn } = useModules();
  const code = u.latest?.otp;
  return (
    <div className="card pin-card" style={roleStyle(u.role)} onClick={() => nav(`/p/${slug}/users/${u.id}`)} role="link" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && nav(`/p/${slug}/users/${u.id}`)}>
      {index < 9 && <kbd className="key">{index + 1}</kbd>}
      <div className="row nowrap">
        <Avatar user={u} />
        <div className="grow">
          <div className="ellipsis" style={{ fontWeight: 600 }}>
            {u.name}
          </div>
          <div className="row" style={{ gap: 4 }}>
            <RoleBadge role={u.role} />
            {!!u.activeRules && <span className="badge warn" title="Scenario rules active">⚡ {u.activeRules} rule{u.activeRules > 1 ? 's' : ''}</span>}
          </div>
        </div>
      </div>
      <div>
        <div className="small faint">{code ? `Latest code · ${CHANNEL_LABEL[u.latest!.otpChannel ?? 'email']} · ${timeAgo(u.latest!.otpAt!)}` : 'No code received yet'}</div>
        {code ? (
          <button
            className="code-big"
            title="Click to copy"
            onClick={(e) => {
              e.stopPropagation();
              void copy(code, `Copied ${code}`);
            }}
          >
            {code}
          </button>
        ) : (
          <div className="code-big faint">— — —</div>
        )}
      </div>
      <div className="row nowrap small">
        <div className="channel-counts grow">
          {CHANNELS.filter((c) => isOn(c)).map((c) => {
            const n = u.inbox?.[c];
            return (
              <span key={c} className={`chan ${n?.unread ? 'has' : ''}`} title={`${CHANNEL_LABEL[c]}: ${n?.unread ?? 0} unread / ${n?.total ?? 0}`}>
                <ChannelIcon channel={c} size={12} /> {n?.unread ? n.unread : n?.total ?? 0}
              </span>
            );
          })}
        </div>
        <span className="faint ellipsis" title={u.email ?? ''}>
          {u.latest?.at ? timeAgo(u.latest.at) : ''}
        </span>
        <span onClick={(e) => e.stopPropagation()}>
          <CopyLoginMenu user={u} compact />
        </span>
      </div>
    </div>
  );
}

function UsersTable({ onEdit }: { onEdit: (u: TestUser) => void }) {
  const { slug, overview } = useProject();
  const nav = useNavigate();
  const editGate = useGate(slug)('walkthroughs.run');
  const { isOn } = useModules();
  const phoneOn = isOn('sms') || isOn('whatsapp');
  const unreadOn = anyMessagingOn(isOn);
  const [role, setRole] = useState('');
  const [q, setQ] = useState('');
  const roles = knownRoles(overview.users).filter((r) => overview.users.some((u) => u.role === r));
  const f = q.trim().toLowerCase();
  const list = overview.users.filter(
    (u) => (!role || u.role === role) && (!f || [u.name, u.email, u.phone, u.notes].some((v) => v?.toLowerCase().includes(f))),
  );
  return (
    <div className="card" style={{ overflow: 'hidden' }}>
      <div className="filters users-filters">
        <div className="chips grow">
          <button className={`chip ${role === '' ? 'active' : ''}`} onClick={() => setRole('')}>
            All <span className="n">{overview.users.length}</span>
          </button>
          {roles.map((r) => (
            <button key={r} className={`chip ${role === r ? 'active' : ''}`} onClick={() => setRole(r)}>
              <span className="role-dot" style={roleStyle(r)} />
              {r.replace(/-/g, ' ')} <span className="n">{overview.users.filter((u) => u.role === r).length}</span>
            </button>
          ))}
        </div>
        <input type="search" placeholder="Filter…" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 240 }} />
      </div>
      <div className="table-wrap">
        <table className="users-table">
          <thead>
            <tr>
              <th style={{ width: 28 }}></th>
              <th>User</th>
              <th className="col-sm">Email</th>
              {phoneOn && <th className="col-xl">Phone</th>}
              {unreadOn && <th>Unread</th>}
              <th className="col-sm">Last</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {list.map((u) => (
              <tr key={u.id} className="clickable" onClick={() => nav(`/p/${slug}/users/${u.id}`)}>
                <td>
                  <PinStar user={u} />
                </td>
                <td className="cell-fill">
                  <div className="row nowrap">
                    <Avatar user={u} size="sm" />
                    <span className="ellipsis" style={{ fontWeight: 550 }}>
                      {u.name}
                    </span>
                    <RoleBadge role={u.role} />
                    {u.marketingOptOut && <span className="badge" title="Marketing opt-out">DND</span>}
                    <KeptBadge keep={u.keep} />
                  </div>
                </td>
                <td className="mono col-sm users-email">
                  <div className="ellipsis">{u.email ?? <span className="faint">—</span>}</div>
                </td>
                {phoneOn && <td className="mono col-xl faint users-phone">{u.phone ?? '—'}</td>}
                {unreadOn && <td>{unread(u) > 0 ? <span className="count">{unread(u)}</span> : <span className="faint">0</span>}</td>}
                <td className="small faint col-sm" style={{ whiteSpace: 'nowrap' }}>
                  {u.latest?.at ? timeAgo(u.latest.at) : '—'}
                </td>
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }} onClick={(e) => e.stopPropagation()}>
                  <CopyLoginMenu user={u} compact />
                  <button className="btn xs ghost" onClick={() => onEdit(u)} {...editGate}>
                    Edit
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.length === 0 && <Empty title="No users match" />}
      </div>
    </div>
  );
}

export function RecentActivity() {
  const { slug, overview } = useProject();
  const path = `/api/projects/${slug}/messages${qs({ limit: 30 })}`;
  const msgs = useFetch<Message[]>(path, [path]);
  const reload = useDebounced(() => void msgs.reload(), 200);
  useHubEvents(slug, (e) => {
    if (e.type === 'message.created' || e.type === 'project.reset' || e.type === 'message.updated') reload();
  });
  const byId = useMemo(() => new Map(overview.users.map((u) => [u.id, u])), [overview.users]);
  // Repeated messages (same person, same text in a row) collapse into one line with a count; at most 8 lines.
  const list = useMemo(() => {
    const out: { m: Message; n: number }[] = [];
    for (const m of msgs.data ?? []) {
      const prev = out[out.length - 1];
      const key = (x: Message) => `${x.testUserId ?? x.to}|${x.subject ?? x.bodyText?.slice(0, 80)}`;
      if (prev && key(prev.m) === key(m)) prev.n++;
      else out.push({ m, n: 1 });
    }
    return out.slice(0, 8);
  }, [msgs.data]);
  return (
    <div className="card" style={{ overflow: 'hidden' }}>
      <div className="card-head">
        <h3>Recent activity</h3>
        <Link to={`/p/${slug}/traffic`} className="small">
          Traffic log →
        </Link>
      </div>
      {list.length === 0 && !msgs.loading ? (
        <Empty title="Nothing yet">Messages your app sends show up here live.</Empty>
      ) : (
        <div className="activity">
          {list.map(({ m, n }) => {
            const u = m.testUserId ? byId.get(m.testUserId) : undefined;
            const to = u ? `/p/${slug}/users/${u.id}?m=${m.id}` : `/p/${slug}/unassigned?m=${m.id}`;
            return (
              <Link key={m.id} to={to} className="act">
                <ChannelIcon channel={m.channel} size={14} />
                <div style={{ minWidth: 0 }}>
                  <div className="row nowrap small">
                    {u ? <Avatar user={u} size="sm" /> : <span className="badge">unassigned</span>}
                    <span className="ellipsis" style={{ fontWeight: m.readAt ? 400 : 650 }}>
                      {u?.name ?? m.to}
                    </span>
                  </div>
                  <div className="small faint ellipsis">
                    {m.subject ?? m.bodyText?.slice(0, 80)}
                    {n > 1 && <span className="act-repeat"> ×{n}</span>}
                  </div>
                </div>
                <div className="stack" style={{ gap: 2, alignItems: 'flex-end' }}>
                  <span className="small faint" style={{ whiteSpace: 'nowrap' }}>
                    {timeAgo(m.createdAt)}
                  </span>
                  {m.otp && <span className="otp small">{m.otp}</span>}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** Modules whose flows involve test users (inboxes, sign-in, authenticator codes, payers). */
const USER_MODULES: ModuleId[] = ['email', 'sms', 'whatsapp', 'login', 'twofa', 'nafath', 'payments'];

/** Do test users matter on this project's home? A module that uses them is on, or users already exist. */
export function useUsersRelevant(): boolean {
  const { overview } = useProject();
  const { isOn } = useModules();
  return overview.users.length > 0 || USER_MODULES.some(isOn);
}

/** Short names of the Providers-page categories for the home's subtitles. */
const CATEGORY_SHORT: Record<string, string> = { email: 'email', sms: 'SMS', whatsapp: 'WhatsApp', login: 'login', payments: 'payments', llm: 'LLM', push: 'push', einvoice: 'e-invoicing', nafath: 'Nafath' };

/**
 * Provider instances the user set up across the visible categories; the always-on LLM APIs do not count (falls back to
 * the channel count on servers without providerCounts).
 */
export function visibleProviderTotal(ov: Overview): number {
  return configuredProviderTotal(ov.project.settings, ov.providerCounts) ?? visibleChannelProviders(ov);
}

/** "email 1 · payments 2": the visible categories (LLM aside) that have instances; '' when none (or unknown). */
export function visibleProviderSummary(ov: Overview): string {
  const c = configuredProviderCounts(ov.project.settings, ov.providerCounts);
  if (!c) return '';
  return Object.entries(c)
    .filter(([, n]) => n > 0)
    .map(([k, n]) => `${CATEGORY_SHORT[k] ?? k} ${n}`)
    .join(' · ');
}

/** What the empty Providers step asks for: one category named exactly, a few listed, everything as before. */
const ADD_ONE: Record<string, string> = {
  email: 'Add an email provider',
  sms: 'Add an SMS provider',
  whatsapp: 'Add a WhatsApp provider',
  login: 'Add a login provider',
  payments: 'Add a payment gateway',
  llm: 'Add an LLM API',
  push: 'Add a push provider',
  einvoice: 'Add a ZATCA endpoint',
  nafath: 'Add a Nafath provider',
};
function addProviderHint(all: boolean, isOn: (id: ModuleId) => boolean): string {
  if (all) return 'Add an email, SMS or login provider';
  const cats = PROVIDER_TABS.map((t) => t.id).filter((id) => id !== 'llm' && providerCategoryOn(id, isOn));
  if (cats.length === 1) return ADD_ONE[cats[0]] ?? 'Add a provider';
  const names = cats.slice(0, 3).map((c) => CATEGORY_SHORT[c] ?? c);
  return `Add a provider: ${names.length > 1 ? `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}` : names[0] ?? ''}${cats.length > 3 ? '…' : ''}`;
}

/** Users, unread, providers and requests; each tile opens its section. Tiles that do not apply to the modules go. */
export function HomeStats({ className = '' }: { className?: string }) {
  const { slug, overview } = useProject();
  const { stats, users } = overview;
  const { isOn } = useModules();
  const usersOn = useUsersRelevant();
  const unreadN = users.reduce((n, u) => n + unread(u), 0);
  const providersOn = navItemOn('providers', isOn);
  const providerSub = visibleProviderSummary(overview);
  // The row has one column per tile (ov-stats n-<count>), so 3 tiles fill the row instead of leaving a gap.
  const n = 1 + (usersOn ? 1 : 0) + (anyMessagingOn(isOn) ? 1 : 0) + (providersOn ? 1 : 0);
  return (
    <StatTiles label="Project numbers" compact className={`${className} n-${n}`}>
      {usersOn && <StatTile label="Users" icon={<Icon name="users" size={14} />} value={stats.users} sub={`${users.filter((u) => u.pinned > 0).length} pinned`} to={`/p/${slug}/users`} />}
      {anyMessagingOn(isOn) && <StatTile label="Unread" icon={<Icon name="inbox" size={14} />} value={unreadN} sub={`of ${stats.messages} messages`} tone={unreadN ? 'accent' : undefined} to={`/p/${slug}/users`} />}
      {providersOn && <StatTile label="Providers" icon={<Icon name="plug" size={14} />} value={visibleProviderTotal(overview)} sub={providerSub || undefined} to={`/p/${slug}/providers`} />}
      <StatTile label="Requests" icon={<Icon name="activity" size={14} />} value={stats.logs} sub="in the traffic log" to={`/p/${slug}/traffic`} />
    </StatTiles>
  );
}

/** The getting-started steps; Users, Providers and First message only when the project's modules use them. */
export function useSetupSteps(): { done: boolean; label: string; hint: string; to: string; cta: string }[] {
  const { slug, overview } = useProject();
  const { all, isOn } = useModules();
  const usersOn = useUsersRelevant();
  const { stats } = overview;
  const providers = visibleProviderTotal(overview);
  return [
    ...(usersOn ? [{ done: stats.users > 0, label: 'Test users', hint: stats.users ? `${stats.users} ${anyMessagingOn(isOn) ? 'users with inboxes' : 'test users'}` : 'Generate users per role', to: `/p/${slug}/users?new=generate`, cta: stats.users ? 'Users' : 'Generate' }] : []),
    ...(navItemOn('providers', isOn) ? [{ done: providers > 0, label: 'Providers', hint: providers ? `${providers} fake provider${providers === 1 ? '' : 's'} running` : addProviderHint(all, isOn), to: `/p/${slug}/providers`, cta: providers ? 'Open' : 'Add' }] : []),
    { done: stats.logs > 0, label: 'Connect your app', hint: stats.logs ? 'Your app is sending requests' : 'Point your app at stubyard', to: `/p/${slug}/setup`, cta: 'Snippets' },
    ...(anyMessagingOn(isOn) ? [{ done: stats.messages > 0, label: 'First message', hint: stats.messages ? `${stats.messages} messages received` : 'Send a sign-up or login code', to: `/p/${slug}/traffic`, cta: 'Traffic' }] : []),
  ];
}

/** Getting started: what is set up, with a link for each step. */
export function SetupStatus() {
  const { slug } = useProject();
  const steps = useSetupSteps();
  const done = steps.filter((s) => s.done).length;
  return (
    <section className="card setup-card" aria-labelledby="setup-h">
      <div className="card-head">
        <h2 id="setup-h">Setup</h2>
        <span className="row nowrap small">
          <Link to={`/p/${slug}/settings?tab=checks`} title="Content checks: see Settings">
            <LintCounter />
          </Link>
          <span className="faint">
            {done}/{steps.length} done
          </span>
        </span>
      </div>
      <ol className="setup-list">
        {steps.map((s) => (
          <li key={s.label} className={`setup-step ${s.done ? 'done' : ''}`}>
            <span className="setup-mark" aria-label={s.done ? 'Done' : 'To do'}>
              {s.done ? <Icon name="check" size={13} /> : null}
            </span>
            <span className="grow">
              <span className="setup-label">{s.label}</span>
              <span className="setup-hint">{s.hint}</span>
            </span>
            <Link to={s.to} className="btn sm">
              {s.cta}
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
