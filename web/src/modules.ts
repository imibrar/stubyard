/**
 * Project modules catalog: the feature areas a project can choose (Settings → Modules, the create flow, nav
 * filtering). Ids match server/src/projects/modules.ts MODULE_IDS. Stored in project.settings.modules:
 * absent = everything on (also modules added later); { on: [...] } = only those (later modules stay hidden);
 * gateways absent = every payment gateway. Hiding is UI only: traffic to a hidden module still works.
 *
 * Core sections are always shown and are not modules: Overview, Users, Features, Traffic log, Connect your app,
 * Settings, Members. Unassigned shows when any messaging module (email, sms, whatsapp) is on; Providers shows when
 * any module with a provider category is on.
 */
import { useMemo } from 'react';
import type { ProjectModules, ProjectSettings } from './api';
import type { IconName } from './components/people';
import { useProjectMaybe } from './context';
import type { PaymentPresetId } from './paymentsApi';

export type ModuleId =
  | 'email'
  | 'sms'
  | 'whatsapp'
  | 'push'
  | 'login'
  | 'twofa'
  | 'nafath'
  | 'payments'
  | 'einvoice'
  | 'storage'
  | 'mocks'
  | 'webhooks'
  | 'llm'
  | 'auto-replies'
  | 'scheduled'
  | 'storyboards'
  | 'runs'
  | 'chat'
  | 'mcp-tester';

export type ModuleGroupId = 'messaging' | 'signin' | 'payments' | 'compliance' | 'apis' | 'automation' | 'ai';

export interface ModuleGroup {
  id: ModuleGroupId;
  label: string;
}

export interface ModuleDef {
  id: ModuleId;
  label: string;
  /** One line for the picker. */
  description: string;
  icon: IconName;
  group: ModuleGroupId;
  /** Project nav item ids (nav.ts NAV_GROUPS) this module controls. */
  navIds: string[];
  /** Providers-page category ids (nav.ts PROVIDER_TABS) this module controls. */
  providerCategories: string[];
}

export const MODULE_GROUPS: ModuleGroup[] = [
  { id: 'messaging', label: 'Messaging' },
  { id: 'signin', label: 'Sign-in & security' },
  { id: 'payments', label: 'Payments' },
  { id: 'compliance', label: 'Compliance' },
  { id: 'apis', label: 'APIs & data' },
  { id: 'automation', label: 'Automation' },
  { id: 'ai', label: 'AI tools' },
];

/** Every module, in catalog order (same order as the server's MODULE_IDS). */
export const MODULES: ModuleDef[] = [
  { id: 'email', label: 'Email', description: 'SMTP and email APIs; mail lands in the test users’ inboxes.', icon: 'mail', group: 'messaging', navIds: [], providerCategories: ['email'] },
  { id: 'sms', label: 'SMS & Verify', description: 'Twilio, Vonage, Saudi / GCC SMS gateways and Verify APIs.', icon: 'chat', group: 'messaging', navIds: [], providerCategories: ['sms'] },
  { id: 'whatsapp', label: 'WhatsApp', description: 'WhatsApp Cloud API and 360dialog messages and templates.', icon: 'chat', group: 'messaging', navIds: [], providerCategories: ['whatsapp'] },
  { id: 'push', label: 'Push', description: 'FCM and APNs push notifications and devices.', icon: 'bell', group: 'messaging', navIds: ['push'], providerCategories: ['push'] },
  { id: 'login', label: 'Login (OAuth / OIDC)', description: 'Fake Google, Microsoft, GitHub, Apple and generic OIDC sign-in.', icon: 'lock', group: 'signin', navIds: [], providerCategories: ['login'] },
  { id: 'twofa', label: 'Authenticator (2FA)', description: 'TOTP codes for test users’ authenticator apps.', icon: 'key', group: 'signin', navIds: ['authenticator'], providerCategories: [] },
  { id: 'nafath', label: 'Nafath', description: 'Saudi national SSO / MFA requests and callbacks.', icon: 'shield', group: 'signin', navIds: [], providerCategories: ['nafath'] },
  { id: 'payments', label: 'Payments', description: 'Payment gateways, checkouts, refunds and outcome rules.', icon: 'card', group: 'payments', navIds: ['payments'], providerCategories: ['payments'] },
  { id: 'einvoice', label: 'E-invoicing (ZATCA)', description: 'ZATCA Fatoora onboarding, reporting and clearance.', icon: 'flag', group: 'compliance', navIds: ['einvoice'], providerCategories: ['einvoice'] },
  { id: 'storage', label: 'Storage', description: 'S3-compatible buckets and file uploads.', icon: 'database', group: 'apis', navIds: ['storage'], providerCategories: [] },
  { id: 'mocks', label: 'API mocks', description: 'HTTP stubs and scenarios, generated from OpenAPI specs.', icon: 'braces', group: 'apis', navIds: ['mocks'], providerCategories: [] },
  { id: 'webhooks', label: 'Webhooks', description: 'Receive webhooks and send signed ones to your app.', icon: 'webhook', group: 'apis', navIds: ['webhooks'], providerCategories: [] },
  { id: 'llm', label: 'LLM mocks', description: 'Scripted OpenAI / Anthropic / Gemini APIs, calls and recordings.', icon: 'sparkle', group: 'apis', navIds: ['llm'], providerCategories: ['llm'] },
  { id: 'auto-replies', label: 'Auto-replies', description: 'Rules and AI personas that answer messages.', icon: 'reply', group: 'automation', navIds: ['auto-replies'], providerCategories: [] },
  { id: 'scheduled', label: 'Scheduled', description: 'Send later and repeating actions.', icon: 'clock', group: 'automation', navIds: ['scheduled'], providerCategories: [] },
  { id: 'storyboards', label: 'Storyboards', description: 'Manual test walkthroughs, data sets and login recipes.', icon: 'list-checks', group: 'automation', navIds: ['storyboards'], providerCategories: [] },
  { id: 'runs', label: 'Test runs', description: 'Isolated runs for parallel test workers.', icon: 'play', group: 'automation', navIds: ['runs'], providerCategories: [] },
  { id: 'chat', label: 'AI chat', description: 'Chat with agents, saved prompts and model comparisons.', icon: 'chat', group: 'ai', navIds: ['chat'], providerCategories: [] },
  { id: 'mcp-tester', label: 'MCP tester', description: 'Call MCP servers’ tools, resources and prompts.', icon: 'terminal', group: 'ai', navIds: ['mcp-tester'], providerCategories: [] },
];

export const MODULE_IDS: ModuleId[] = MODULES.map((m) => m.id);
export const findModule = (id: string): ModuleDef | undefined => MODULES.find((m) => m.id === id);

/** Modules whose messages land in the inboxes: the Unassigned inbox shows when any is on. */
export const MESSAGING_MODULES: ModuleId[] = ['email', 'sms', 'whatsapp'];

/** Nav item ids that are always shown (not modules). 'unassigned' and 'providers' are derived: see navItemOn. */
export const CORE_NAV_IDS = ['overview', 'users', 'features', 'traffic', 'setup', 'settings', 'members'];

// ---------------- payment gateways ----------------

export type GatewayRegion = 'saudi-gcc' | 'pakistan' | 'global' | 'bnpl';
export const GATEWAY_REGION_LABELS: Record<GatewayRegion, string> = { 'saudi-gcc': 'Saudi / GCC', pakistan: 'Pakistan', global: 'Global', bnpl: 'BNPL' };

export interface GatewayMeta {
  id: PaymentPresetId;
  name: string;
  region: GatewayRegion;
}

/** Payment gateways (ids are the payment preset ids), in the server's PAYMENT_PRESET_IDS order. */
export const GATEWAYS: GatewayMeta[] = [
  { id: 'stripe-checkout', name: 'Stripe', region: 'global' },
  { id: 'paytabs', name: 'PayTabs', region: 'saudi-gcc' },
  { id: 'paypal', name: 'PayPal', region: 'global' },
  { id: 'hyperpay', name: 'HyperPay', region: 'saudi-gcc' },
  { id: 'moyasar', name: 'Moyasar', region: 'saudi-gcc' },
  { id: 'tap', name: 'Tap Payments', region: 'saudi-gcc' },
  { id: 'tabby', name: 'Tabby', region: 'bnpl' },
  { id: 'tamara', name: 'Tamara', region: 'bnpl' },
  { id: 'checkout', name: 'Checkout.com', region: 'global' },
  { id: 'aps', name: 'Amazon Payment Services', region: 'saudi-gcc' },
  { id: 'myfatoorah', name: 'MyFatoorah', region: 'saudi-gcc' },
  { id: 'geidea', name: 'Geidea', region: 'saudi-gcc' },
  { id: 'jazzcash', name: 'JazzCash', region: 'pakistan' },
  { id: 'easypaisa', name: 'Easypaisa', region: 'pakistan' },
];

/** Name and region of a gateway id (falls back to the id, region Global, for an unknown one). */
export function gatewayMeta(id: string): GatewayMeta {
  return GATEWAYS.find((g) => g.id === id) ?? { id: id as PaymentPresetId, name: id, region: 'global' };
}

// ---------------- presets ----------------

export interface ModulePreset {
  id: string;
  label: string;
  description: string;
  /** The settings.modules value to save; null = everything (removes the key). */
  modules: ProjectModules | null;
}

export const MODULE_PRESETS: ModulePreset[] = [
  { id: 'everything', label: 'Everything', description: 'Every module, including ones added in later releases.', modules: null },
  { id: 'email-2fa', label: 'Email + 2FA', description: 'Email inboxes and authenticator codes.', modules: { on: ['email', 'twofa'] } },
  { id: 'messaging', label: 'Messaging', description: 'Email, SMS, WhatsApp and push.', modules: { on: ['email', 'sms', 'whatsapp', 'push'] } },
  { id: 'payments', label: 'Payments', description: 'Payment gateways and webhooks.', modules: { on: ['payments', 'webhooks'] } },
  { id: 'data', label: 'Data & APIs', description: 'File storage, API mocks, webhooks and LLM APIs.', modules: { on: ['storage', 'mocks', 'webhooks', 'llm'] } },
  { id: 'automation', label: 'Automation & AI', description: 'Auto-replies, schedules, storyboards, runs, AI chat and the MCP tester.', modules: { on: ['auto-replies', 'scheduled', 'storyboards', 'runs', 'chat', 'mcp-tester'] } },
  {
    id: 'saudi',
    label: 'Saudi stack',
    description: 'SMS, WhatsApp, Nafath, ZATCA and the Saudi gateways.',
    modules: { on: ['sms', 'whatsapp', 'nafath', 'payments', 'einvoice'], gateways: ['hyperpay', 'moyasar', 'tap', 'tabby', 'tamara'] },
  },
];

// ---------------- checks ----------------

/** Is the module on for these settings? No `modules` = everything on. */
export function isModuleOn(settings: Pick<ProjectSettings, 'modules'> | null | undefined, id: ModuleId): boolean {
  const m = settings?.modules;
  return !m || m.on.includes(id);
}

/** Is the payment gateway shown? Needs 'payments' on; no `gateways` list = every gateway. */
export function isGatewayOn(settings: Pick<ProjectSettings, 'modules'> | null | undefined, gatewayId: string): boolean {
  if (!isModuleOn(settings, 'payments')) return false;
  const g = settings?.modules?.gateways;
  return !g || (g as string[]).includes(gatewayId);
}

/** Is any messaging module on (shows the Unassigned inbox)? */
export const anyMessagingOn = (isOn: (id: ModuleId) => boolean) => MESSAGING_MODULES.some(isOn);

/** Is a Providers-page category shown? Categories no module claims stay shown. */
export function providerCategoryOn(category: string, isOn: (id: ModuleId) => boolean): boolean {
  const owners = MODULES.filter((m) => m.providerCategories.includes(category));
  return owners.length === 0 || owners.some((m) => isOn(m.id));
}

/** Connect your app (setup guide) section id prefix → the module it belongs to (server/src/setup/guide.ts ids). */
const SETUP_SECTION_MODULES: Record<string, ModuleId> = { email: 'email', sms: 'sms', whatsapp: 'whatsapp', auth: 'login', storage: 'storage', nafath: 'nafath', webhooks: 'webhooks' };

/** Is a Connect your app section shown? Sections no module claims stay shown. */
export function setupSectionOn(sectionId: string, isOn: (id: ModuleId) => boolean): boolean {
  const owner = SETUP_SECTION_MODULES[sectionId.split('-')[0]];
  return !owner || isOn(owner);
}

/**
 * Is a project nav item shown? Core items always; 'unassigned' when a messaging module is on; 'providers' when any
 * module with a provider category is on; module items when their module is on; items no module claims stay shown.
 */
export function navItemOn(navId: string, isOn: (id: ModuleId) => boolean): boolean {
  if (navId === 'unassigned') return anyMessagingOn(isOn);
  if (navId === 'providers') return MODULES.some((m) => m.providerCategories.length > 0 && isOn(m.id));
  const owners = MODULES.filter((m) => m.navIds.includes(navId));
  return owners.length === 0 || owners.some((m) => isOn(m.id));
}

export interface ModulesState {
  /** True when the project has no module list (everything on), or outside a project. */
  all: boolean;
  isOn: (id: ModuleId) => boolean;
  gatewayOn: (id: string) => boolean;
  /** The modules that are on (every module when `all`). */
  on: Set<ModuleId>;
}

/**
 * The current project's modules; outside a project everything is on. Keyed on the value, not the object: a project
 * reload with the same modules keeps the same state (and isOn) identity.
 */
export function useModules(): ModulesState {
  const key = JSON.stringify(useProjectMaybe()?.overview.project.settings.modules ?? null);
  return useMemo(() => {
    const modules = JSON.parse(key) as ProjectModules | null;
    const settings = { modules };
    const on = new Set<ModuleId>(modules ? MODULE_IDS.filter((id) => modules.on.includes(id)) : MODULE_IDS);
    return { all: !modules, isOn: (id) => on.has(id), gatewayOn: (id) => isGatewayOn(settings, id), on };
  }, [key]);
}
