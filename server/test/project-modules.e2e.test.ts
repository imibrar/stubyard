import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pino } from 'pino';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.js';
import { buildApp } from '../src/http/app.js';
import { createHub } from '../src/index.js';
import { PAYMENT_PRESET_IDS } from '../src/payments/repo.js';
import { GATEWAYS } from '../src/payments/presets.js';
import { GATEWAY_IDS, isGatewayOn, isModuleOn, MODULE_IDS, normalizeModules } from '../src/projects/modules.js';

/** Project modules (settings.modules): create, PATCH, null reset, validation and export / import. */
describe('project modules', () => {
  let app: Awaited<ReturnType<typeof buildApp>>['app'];
  let hub: ReturnType<typeof createHub>;
  let dataDir: string;

  beforeAll(async () => {
    dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'stubyard-modules-'));
    const config = loadConfig({ host: '127.0.0.1', httpPort: 0, dataDir, webDir: path.join(dataDir, 'no-web'), logLevel: 'silent', maintenanceIntervalMs: 0, admin: null });
    hub = createHub(config, { mailpit: null, tls: false, dbFile: ':memory:', logger: pino({ level: 'silent' }) });
    ({ app } = await buildApp(hub, pino({ level: 'silent' })));
  });

  afterAll(async () => {
    await app?.close();
    hub?.db.close();
    fs.rmSync(dataDir, { recursive: true, force: true });
  });

  const req = (method: 'GET' | 'POST' | 'PATCH', url: string, payload?: unknown) => app.inject({ method, url, payload: payload as object | undefined });

  it('gateway ids are the payment presets', () => {
    expect([...GATEWAY_IDS].sort()).toEqual(GATEWAYS.map((g) => g.preset).sort());
    expect(GATEWAY_IDS).toBe(PAYMENT_PRESET_IDS);
  });

  it('a project created without modules has everything on', async () => {
    const res = await req('POST', '/api/projects', { name: 'Plain' });
    expect(res.statusCode).toBe(201);
    const p = res.json();
    expect(p.settings.modules).toBeUndefined();
    expect(MODULE_IDS.every((id) => isModuleOn(p.settings, id))).toBe(true);
    expect(isGatewayOn(p.settings, 'moyasar')).toBe(true);
  });

  it('creates with modules, normalised (catalog order, no duplicates)', async () => {
    const res = await req('POST', '/api/projects', { name: 'Saudi', settings: { modules: { on: ['payments', 'sms', 'sms', 'nafath'], gateways: ['tap', 'moyasar'] } } });
    expect(res.statusCode).toBe(201);
    expect(res.json().settings.modules).toEqual({ on: ['sms', 'nafath', 'payments'], gateways: ['moyasar', 'tap'] });
    const got = (await req('GET', '/api/projects/saudi')).json();
    expect(got.settings.modules).toEqual({ on: ['sms', 'nafath', 'payments'], gateways: ['moyasar', 'tap'] });
    expect(isModuleOn(got.settings, 'email')).toBe(false);
    expect(isGatewayOn(got.settings, 'tap')).toBe(true);
    expect(isGatewayOn(got.settings, 'stripe-checkout')).toBe(false);
    const listed = (await req('GET', '/api/projects')).json() as { slug: string; settings: { modules?: unknown } }[];
    expect(listed.find((p) => p.slug === 'saudi')!.settings.modules).toEqual({ on: ['sms', 'nafath', 'payments'], gateways: ['moyasar', 'tap'] });
  });

  it('creates the default SMTP email instance only when email is on', async () => {
    const providers = async (slug: string) => (await req('GET', `/api/projects/${slug}/providers`)).json() as { preset: string; slug: string }[];
    // Everything on (no modules) and a list that includes email: the default instance exists.
    expect((await providers('plain')).map((p) => p.preset)).toContain('smtp');
    let res = await req('POST', '/api/projects', { name: 'With mail', settings: { modules: { on: ['sms', 'email'] } } });
    expect(res.statusCode).toBe(201);
    expect(await providers('with-mail')).toEqual([expect.objectContaining({ preset: 'smtp', slug: 'mail' })]);
    // Email left out: no email instance (traffic to email would still work once one is added).
    res = await req('POST', '/api/projects', { name: 'No mail', settings: { modules: { on: ['sms', 'nafath'] } } });
    expect(res.statusCode).toBe(201);
    expect(await providers('no-mail')).toEqual([]);
  });

  it('PATCH sets modules, keeps other settings, and null resets to everything', async () => {
    await req('POST', '/api/projects', { name: 'Patchy', settings: { phonePrefix: '+966' } });
    let res = await req('PATCH', '/api/projects/patchy', { settings: { modules: { on: ['email', 'twofa'] } } });
    expect(res.statusCode).toBe(200);
    expect(res.json().settings).toMatchObject({ phonePrefix: '+966', modules: { on: ['email', 'twofa'] } });

    // Another settings PATCH without modules leaves them alone.
    res = await req('PATCH', '/api/projects/patchy', { settings: { otpRegex: '(\\d{6})' } });
    expect(res.json().settings.modules).toEqual({ on: ['email', 'twofa'] });

    res = await req('PATCH', '/api/projects/patchy', { settings: { modules: null } });
    expect(res.statusCode).toBe(200);
    expect('modules' in res.json().settings).toBe(false);
    expect(res.json().settings.phonePrefix).toBe('+966');
    const row = hub.db.prepare('SELECT settings FROM projects WHERE slug = ?').get('patchy') as { settings: string };
    expect(JSON.parse(row.settings)).not.toHaveProperty('modules');
  });

  it('drops gateways when payments is off', async () => {
    const res = await req('POST', '/api/projects', { name: 'No pay', settings: { modules: { on: ['email'], gateways: ['tap'] } } });
    expect(res.statusCode).toBe(201);
    expect(res.json().settings.modules).toEqual({ on: ['email'] });
    expect(isGatewayOn(res.json().settings, 'tap')).toBe(false);
  });

  it('a gateway list naming every gateway is stored as absent (every gateway, also later ones)', async () => {
    let res = await req('POST', '/api/projects', { name: 'All gw', settings: { modules: { on: ['payments'], gateways: [...GATEWAY_IDS].reverse() } } });
    expect(res.statusCode).toBe(201);
    expect(res.json().settings.modules).toEqual({ on: ['payments'] });
    res = await req('PATCH', '/api/projects/all-gw', { settings: { modules: { on: ['payments'], gateways: [...GATEWAY_IDS] } } });
    expect(res.json().settings.modules).toEqual({ on: ['payments'] });
    expect(normalizeModules({ on: ['payments'], gateways: GATEWAY_IDS.slice(1) })).toEqual({ on: ['payments'], gateways: GATEWAY_IDS.slice(1) });
  });

  it('create rejects settings that are not an object', async () => {
    for (const settings of ['email', ['email'], 5]) {
      const res = await req('POST', '/api/projects', { name: 'Bad settings', settings });
      expect(res.statusCode).toBe(400);
    }
    expect((await req('GET', '/api/projects/bad-settings')).statusCode).toBe(404);
  });

  it('unknown module ids → 400', async () => {
    let res = await req('POST', '/api/projects', { name: 'Bad', settings: { modules: { on: ['email', 'telepathy'] } } });
    expect(res.statusCode).toBe(400);
    expect(res.json().error ?? res.body).toMatch(/unknown module "telepathy"/);
    expect((await req('GET', '/api/projects/bad')).statusCode).toBe(404);

    res = await req('PATCH', '/api/projects/plain', { settings: { modules: { on: ['nope'] } } });
    expect(res.statusCode).toBe(400);
    res = await req('PATCH', '/api/projects/plain', { settings: { modules: { on: 'email' } } });
    expect(res.statusCode).toBe(400);
    res = await req('PATCH', '/api/projects/plain', { settings: { modules: ['email'] } });
    expect(res.statusCode).toBe(400);
    expect((await req('GET', '/api/projects/plain')).json().settings.modules).toBeUndefined();
  });

  it('unknown gateway ids → 400', async () => {
    const res = await req('PATCH', '/api/projects/plain', { settings: { modules: { on: ['payments'], gateways: ['moyasar', 'bitpay'] } } });
    expect(res.statusCode).toBe(400);
    expect(res.json().error ?? res.body).toMatch(/unknown gateway "bitpay"/);
  });

  it('export / import keeps modules', async () => {
    const exported = (await req('GET', '/api/projects/saudi/export')).json();
    expect(exported.project.settings.modules).toEqual({ on: ['sms', 'nafath', 'payments'], gateways: ['moyasar', 'tap'] });
    const res = await req('POST', '/api/projects/import', { json: exported, slug: 'saudi-copy' });
    expect(res.statusCode).toBe(201);
    expect((await req('GET', '/api/projects/saudi-copy')).json().settings.modules).toEqual({ on: ['sms', 'nafath', 'payments'], gateways: ['moyasar', 'tap'] });
  });

  it('import from a newer release drops unknown module / gateway ids instead of failing', async () => {
    const exported = (await req('GET', '/api/projects/saudi/export')).json();
    exported.project.settings.modules = { on: ['sms', 'future-thing', 'payments'], gateways: ['tap', 'future-pay'] };
    const res = await req('POST', '/api/projects/import', { json: exported, slug: 'saudi-future' });
    expect(res.statusCode).toBe(201);
    expect((await req('GET', '/api/projects/saudi-future')).json().settings.modules).toEqual({ on: ['sms', 'payments'], gateways: ['tap'] });
  });

  it('import whose module ids are all unknown means everything; a deliberately empty list stays empty', async () => {
    const exported = (await req('GET', '/api/projects/saudi/export')).json();
    exported.project.settings.modules = { on: ['future-a', 'future-b'] };
    let res = await req('POST', '/api/projects/import', { json: exported, slug: 'saudi-all-future' });
    expect(res.statusCode).toBe(201);
    expect((await req('GET', '/api/projects/saudi-all-future')).json().settings.modules).toBeUndefined();

    exported.project.settings.modules = { on: [] };
    res = await req('POST', '/api/projects/import', { json: exported, slug: 'saudi-empty' });
    expect(res.statusCode).toBe(201);
    expect((await req('GET', '/api/projects/saudi-empty')).json().settings.modules).toEqual({ on: [] });

    expect(normalizeModules({ on: ['nope'] }, { lenient: true })).toBeNull();
    expect(normalizeModules({ on: [] }, { lenient: true })).toEqual({ on: [] });
  });

  it('normalizeModules: null / undefined mean everything', () => {
    expect(normalizeModules(null)).toBeNull();
    expect(normalizeModules(undefined)).toBeNull();
    expect(normalizeModules({ on: [], extra: 1 })).toEqual({ on: [] });
  });
});
