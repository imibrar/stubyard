import type { ModuleId } from './modules';
import type { PaymentPresetId } from './paymentsApi';

export type Channel = 'email' | 'sms' | 'whatsapp';

export interface ProjectSettings {
  otpRegex?: string;
  phonePrefix?: string;
  emailDomain?: string;
  defaultPassword?: string;
  roles?: string[];
  /** Traffic-log retention for this project (days); default from STUBYARD_LOG_RETENTION_DAYS. */
  retentionDays?: number;
  /** Remove captured data older than this many days automatically. */
  autoResetDays?: number;
  /** Content checks switched off (check ids from GET /api/lint/checks). */
  lintDisabled?: string[];
  /** Links to these domains in captured messages are flagged. */
  productionDomains?: string[];
  /** Origins of the app under test (e.g. "http://localhost:3183"); the browser extension finds the project by them. */
  appOrigins?: string[];
  /** Feature areas this project uses (see modules.ts). Absent = everything on; PATCH null to go back to everything. */
  modules?: ProjectModules | null;
}

/** settings.modules: a curated module list; `gateways` absent = every payment gateway. */
export interface ProjectModules {
  on: ModuleId[];
  gateways?: PaymentPresetId[];
}

export type LintSeverity = 'error' | 'warn' | 'info';
export interface LintFinding {
  check: string;
  severity: LintSeverity;
  message: string;
  excerpt?: string;
  where?: string;
}

export interface Project {
  id: string;
  slug: string;
  name: string;
  description: string;
  settings: ProjectSettings;
  createdAt: string;
  updatedAt: string;
  stats?: { users: number; messages: number; unread: number; logs: number; providers: number };
  /** GET /api/projects only: instances per Providers-page category, as on the overview. */
  providerCounts?: Record<string, number>;
}

export type InboxCounts = Record<Channel, { unread: number; total: number }>;

export interface TestUser {
  id: string;
  projectId: string;
  name: string;
  role: string;
  email: string | null;
  phone: string | null;
  whatsapp: string | null;
  marketingOptOut: boolean;
  notes: string;
  /** 0 = not pinned; otherwise the position in the pinned bar. */
  pinned: number;
  /** Keep pin: a shared fixture that walkthrough cleanup never deletes. */
  keep: boolean;
  password: string | null;
  /** Saudi national ID (1…, citizen) or Iqama number (2…, resident) for fake Nafath. */
  nationalId?: string | null;
  /** Nafath identity attributes (firstNameAr, englishFirstName, nationalityCode, dateOfBirthG, gender, …). */
  identity?: Record<string, unknown>;
  /** Ephemeral user of a test run. */
  runId?: string | null;
  createdAt: string;
  inbox?: InboxCounts;
  latest?: UserLatest | null;
  activeRules?: number;
}

export type RuleChannel = 'all' | Channel;

export interface Rule {
  id: string;
  scope: 'user' | 'instance';
  testUserId: string | null;
  providerInstanceId: string | null;
  channel: RuleChannel;
  position: number;
  action: string;
  errorCode: string | null;
  errorMessage: string | null;
  delayMs: number | null;
  failRate: number | null;
  remainingCount: number | null;
  skipCount: number;
  expiresAt: string | null;
  label: string | null;
  hits: number;
  enabled: boolean;
  active: boolean;
  description: string;
  createdAt: string;
}

export interface RulePreset {
  id: string;
  name: string;
  description: string;
  scope: 'user' | 'instance';
}

export interface ConfigField {
  key: string;
  label: string;
  hint?: string;
  placeholder?: string;
  secret?: boolean;
  multiline?: boolean;
}

/** Statuses where the user actually received the message. */
export const RECEIVED = ['delivered', 'complained', 'received'];

export interface UserLatest {
  at: string;
  otp: string | null;
  otpAt: string | null;
  otpChannel: Channel | null;
  /** Links in the latest message. */
  links?: string[];
}

export interface ProviderInstance {
  id: string;
  projectId: string;
  channel: Channel;
  slug: string;
  name: string;
  preset: string;
  labels: string[];
  isDefault: boolean;
  config: Record<string, unknown>;
  defaultAction: string;
  enabled: boolean;
  createdAt: string;
}

export interface Preset {
  id: string;
  channel: Channel;
  name: string;
  description: string;
  available: boolean;
}

export interface Message {
  id: string;
  projectId: string;
  testUserId: string | null;
  providerInstanceId: string | null;
  channel: Channel;
  direction: 'outbound' | 'inbound';
  from: string | null;
  to: string;
  subject: string | null;
  bodyText: string | null;
  hasHtml: boolean;
  attachments: number;
  mailpitId: string | null;
  status: string;
  statusDetail: string | null;
  otp: string | null;
  links: string[];
  logId: string | null;
  providerMessageId?: string | null;
  duplicateOfId?: string | null;
  appliedRule?: { id: string | null; label: string; level: string; action: string } | null;
  metadata: Record<string, unknown>;
  /** Test run the message was attributed to. */
  runId?: string | null;
  /** Content-check findings (errors first). */
  lint?: LintFinding[];
  readAt: string | null;
  createdAt: string;
  mailpit?: { html: string; text: string; raw: string; detail: string; part: string } | null;
}

export interface LogSummary {
  id: string;
  projectId: string | null;
  direction: 'inbound' | 'outbound';
  protocol: 'http' | 'smtp';
  method: string | null;
  url: string | null;
  clientIp: string | null;
  reqBodySize: number | null;
  reqTruncated: boolean;
  resStatus: number | null;
  resBodySize: number | null;
  resTruncated: boolean;
  errorType: string | null;
  errorMessage: string | null;
  outcome: string;
  resolved: Record<string, unknown>;
  parentLogId: string | null;
  receivedAt: string;
  respondedAt: string | null;
  durationMs: number | null;
  /** Test run the request was attributed to (resolved.run holds its key). */
  runId?: string | null;
  /** Worst OpenAPI contract issue (null = clean or not checked). */
  contractLevel?: ContractLevel | null;
  /** Total contract issues (0 when clean or not checked). */
  contractIssues?: number;
}

/** GET /api/logs?contract=… : checked = has a result; issues = error or warn; error = errors only. */
export type LogContractFilter = 'checked' | 'issues' | 'error' | 'warn';

// ---------- OpenAPI contracts (C1); mirrors server/src/contracts/types.ts ----------
export type ContractLevel = 'error' | 'warn' | 'info';
export type ContractSubject = 'mock-request' | 'app-response' | 'provider-request';

export interface ContractIssue {
  /** Check id, e.g. "contract.body" (see CONTRACT_CHECK_LABEL in components/ContractIssues). */
  check: string;
  severity: ContractLevel;
  side: 'request' | 'response';
  where: 'path' | 'query' | 'header' | 'cookie' | 'body' | 'status' | 'content-type' | 'auth' | 'operation';
  name?: string;
  pointer?: string;
  message: string;
  /** At most 80 chars, masked by the server. */
  actual?: string;
  expected?: string;
}

export interface ContractResult {
  v: 1;
  subject: ContractSubject;
  source: 'spec' | 'provider';
  spec: { id: string; name: string; version: string } | null;
  provider: { preset: string; instance: string } | null;
  operation: { key: string; operationId: string | null; deprecated: boolean } | null;
  mode: 'report' | 'strict';
  enforced: boolean;
  level: ContractLevel | null;
  counts: { error: number; warn: number; info: number };
  /** At most 50 issues; `truncated` is set when more were found (counts stay exact). */
  issues: ContractIssue[];
  truncated?: boolean;
}

export interface LogDetail extends LogSummary {
  /** OpenAPI contract check result (null = not checked). */
  contract?: ContractResult | null;
  reqHeaders: Record<string, unknown> | null;
  reqBody: string | null;
  resHeaders: Record<string, unknown> | null;
  resBody: string | null;
  transcript: { at: string; command: string; response: string }[] | null;
}

export interface Authenticator {
  id: string;
  projectId: string;
  testUserId: string | null;
  label: string;
  issuer: string | null;
  account: string | null;
  algorithm: 'SHA1' | 'SHA256' | 'SHA512';
  digits: number;
  period: number;
  secretHint: string;
  createdAt: string;
}

export interface TotpCode {
  code: string;
  nextCode: string;
  period: number;
  remaining: number;
  validFrom: number;
  validUntil: number;
}

export interface AuthenticatorList {
  serverTime: number;
  items: (Authenticator & { current: TotpCode })[];
}

export interface Overview {
  project: Project;
  users: TestUser[];
  unassigned: InboxCounts;
  providers: ProviderInstance[];
  /** Instances per Providers-page tab (email, sms, whatsapp, login, payments, llm, push, einvoice, nafath). */
  providerCounts?: Record<string, number>;
  authenticators: Authenticator[];
  stats: NonNullable<Project['stats']>;
}

export interface Snippet {
  title: string;
  language: string;
  code: string;
}

export interface SetupGuide {
  project: string;
  hosts: { id: string; label: string; host: string; http: string; https: string; smtpPort: number }[];
  sections: { id: string; title: string; description: string; instance?: string; snippets: Snippet[] }[];
  /** publicUrl: STUBYARD_PUBLIC_URL (null when not set); the dashboard's CA trust check uses it when it is https. */
  https: { downloadUrl: string; fingerprint: string | null; names: string[]; steps: Snippet[]; publicUrl?: string | null };
}

export interface SystemInfo {
  name: string;
  version: string;
  ports: { http: number; https: number; smtp: number };
  /** The host ports stubyard is published on (STUBYARD_HOST_HTTP_PORT / STUBYARD_HOST_HTTPS_PORT); missing on older servers. */
  hostPorts?: { http: number; https: number };
  tls: { names: string[]; caFingerprint: string; caCreatedAt: string } | null;
  mailpit: boolean;
  /** Teams mode: the Postgres connection (details for instance admins only; members get { ok }). */
  postgres?: { ok: boolean; latencyMs?: number; serverVersion?: string; schemaVersion?: number | string; error?: string };
  presets: Preset[];
  labels: string[];
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
    /** The whole parsed JSON error body (e.g. { error, conflicts } of a cleanup 409). */
    public body?: unknown,
  ) {
    super(message);
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method,
    headers: body !== undefined ? { 'content-type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new ApiError(res.status, data?.error ?? data?.message ?? `HTTP ${res.status}`, data?.details, data);
  return data as T;
}

export const api = {
  get: <T>(p: string) => request<T>('GET', p),
  post: <T>(p: string, b?: unknown) => request<T>('POST', p, b ?? {}),
  patch: <T>(p: string, b: unknown) => request<T>('PATCH', p, b),
  put: <T>(p: string, b: unknown) => request<T>('PUT', p, b),
  del: <T>(p: string) => request<T>('DELETE', p),
};

export function qs(params: Record<string, string | number | undefined | null | false>): string {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== false && v !== '') u.set(k, String(v));
  const s = u.toString();
  return s ? `?${s}` : '';
}

// ---------- Login providers (fake OAuth / OIDC) ----------
export interface LoginClient {
  clientId: string;
  clientSecret?: string | null;
  redirectUris?: string[];
  name?: string;
}

export interface LoginProviderConfig {
  strict?: boolean;
  issuerMode?: 'request-host' | 'fixed';
  issuer?: string | null;
  issOverride?: string | null;
  browserBaseUrl?: string | null;
  autoLogin?: string | null;
  clients?: LoginClient[];
  flavor?: string;
  [key: string]: unknown;
}

export interface LoginUrls {
  base: string;
  issuer: string;
  discovery: string | null;
  authorize: string;
  token: string;
  userinfo: string | null;
  jwks: string | null;
  revoke: string | null;
  logout: string | null;
}

export interface LoginRule {
  id: string;
  testUserId: string | null;
  stage: string;
  action: string;
  params: Record<string, unknown>;
  remainingCount: number | null;
  skipCount: number;
  expiresAt: string | null;
  label: string | null;
  hits: number;
  enabled: boolean;
  active: boolean;
}

export interface LoginProvider {
  id: string;
  slug: string;
  name: string;
  preset: string;
  presetName: string;
  protocol: 'oidc' | 'oauth2';
  enabled: boolean;
  config: LoginProviderConfig;
  urls: { browser: LoginUrls; backend: LoginUrls; backendLocal: LoginUrls };
  snippets: Snippet[];
  keys: { kid: string; alg: string; status: 'active' | 'retired'; createdAt: string; retiredAt: string | null }[];
  rules: LoginRule[];
  /** Test users with a live SSO session (they skip the account picker). */
  signedIn?: number;
}

/** GET /api/projects/:slug/auth/:provider/sessions entry: one signed-in test user. */
export interface LoginSession {
  userId: string;
  name: string;
  email: string | null;
  role: string | null;
  /** Live sessions of this user (a picker-less re-authorize issues another one). */
  sessions: number;
  signedInAt: string;
  expiresAt: string | null;
}

export interface LoginPresets {
  presets: { id: string; name: string; protocol: 'oidc' | 'oauth2'; description: string; realBase: string; defaultScope: string; pkce: string }[];
  actions: Record<string, string[]>;
  stages: string[];
}
