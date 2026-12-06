import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApiApp } from '../server/src/app.ts';
import { DatabaseRepository } from '../server/src/database/repository.ts';
import type { SmsProvider } from '../server/src/providers/provider.interface.ts';
import { ProviderRegistry } from '../server/src/providers/provider.registry.ts';
import { SmsRiverProvider } from '../server/src/providers/smsriver.provider.ts';
import { SyncService } from '../server/src/services/sync.service.ts';

function buildTestEnvironment(options: { providerShouldFail?: boolean; disableDemoDefault?: boolean } = {}) {
  const repo = new DatabaseRepository({ persistPath: null });
  if (options.disableDemoDefault) {
    repo.updateSettings({ demoMode: false });
    const onlineSimProv = repo.getProviderBySlug('onlinesim');
    if (onlineSimProv) repo.updateProvider(onlineSimProv.id, { enabled: true, status: 'operational' });
  }

  const mockOnlineSim: SmsProvider = {
    slug: 'onlinesim',
    name: 'OnlineSim',
    website: 'https://onlinesim.io',
    authorized: !options.providerShouldFail,
    async getCountries() {
      if (options.providerShouldFail) throw new Error('Network error');
      return [
        {
          isoCode: 'GB',
          name: 'United Kingdom',
          callingCode: '+44',
          flag: '🇬🇧',
          providerCountryCode: '44',
        },
      ];
    },
    async getNumbers() {
      if (options.providerShouldFail) throw new Error('Network error');
      return [
        {
          number: '+44 7402 028 471',
          rawLocalNumber: '7402028471',
          maskedNumber: '+44 740 *** 471',
          countryIsoCode: 'GB',
          countryName: 'United Kingdom',
          callingCode: '+44',
          flag: '🇬🇧',
          status: 'active',
          lastSeenAt: new Date().toISOString(),
        },
      ];
    },
    async getMessages() {
      if (options.providerShouldFail) throw new Error('Network error');
      return [
        {
          providerMessageId: 'msg_live_1',
          sender: 'Verify',
          content: 'Your test verification code is 654321.',
          verificationCode: '654321',
          receivedAt: new Date().toISOString(),
          contentHash: 'hash_live_1',
          sourceName: 'OnlineSim',
        },
      ];
    },
    async getStatus() {
      return {
        slug: 'onlinesim',
        name: 'OnlineSim',
        website: 'https://onlinesim.io',
        available: !options.providerShouldFail,
        authorized: true,
        status: options.providerShouldFail ? 'unavailable' : 'operational',
        reason: options.providerShouldFail ? 'Down' : 'OK',
        checkedAt: new Date().toISOString(),
      };
    },
    normalizeResponse() {
      return { countries: [], numbers: [], messages: [] };
    },
  };

  const registry = new ProviderRegistry([mockOnlineSim, new SmsRiverProvider()]);
  const sync = new SyncService(repo, registry);
  const app = createApiApp({ repo, sync });

  return { app, repo, sync };
}

describe('SMS HUB API & Security Integration Tests', () => {
  it('starts in Demo Mode by default with mock countries, numbers, messages, and Demo Admin access', async () => {
    const { app } = buildTestEnvironment();

    const config = await request(app).get('/api/public/config');
    expect(config.status).toBe(200);
    expect(config.body.demoMode).toBe(true);

    const countries = await request(app).get('/api/countries');
    expect(countries.status).toBe(200);
    expect(countries.body.demoMode).toBe(true);
    expect(countries.body.countries.length).toBeGreaterThan(0);

    const numbers = await request(app).get('/api/numbers');
    expect(numbers.status).toBe(200);
    expect(numbers.body.items.length).toBeGreaterThan(0);
    expect(numbers.body.items[0].isDemo).toBe(true);

    const authStatus = await request(app).get('/api/admin/auth-status');
    expect(authStatus.status).toBe(200);
    expect(authStatus.body.authenticated).toBe(true);
    expect(authStatus.body.demoAdminMode).toBe(true);

    const dash = await request(app).get('/api/admin/dashboard');
    expect(dash.status).toBe(200);
    expect(dash.body.stats.totalNumbers).toBeGreaterThan(0);
  });

  it('serves live provider endpoints and SEO routes when Demo Mode is turned off', async () => {
    const { app, sync } = buildTestEnvironment({ disableDemoDefault: true });
    await sync.syncAllEnabledProviders({ includeInitialMessages: true });

    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);
    expect(health.body.status).toBe('ok');

    const countries = await request(app).get('/api/countries');
    expect(countries.status).toBe(200);
    expect(countries.body.countries).toHaveLength(1);
    expect(countries.body.countries[0].isoCode).toBe('GB');

    const numbers = await request(app).get('/api/numbers?country=GB');
    expect(numbers.status).toBe(200);
    expect(numbers.body.items).toHaveLength(1);
    const numId = numbers.body.items[0].id;

    const inbox = await request(app).get(`/api/numbers/${numId}`);
    expect(inbox.status).toBe(200);
    expect(inbox.body.number.number).toContain('+44');

    const msgs = await request(app).get(`/api/numbers/${numId}/messages`);
    expect(msgs.status).toBe(200);
    expect(msgs.body.items).toHaveLength(1);
    expect(msgs.body.items[0].verificationCode).toBe('654321');

    const robots = await request(app).get('/robots.txt');
    expect(robots.status).toBe(200);
    expect(robots.text).toContain('Disallow: /admin');

    const sitemap = await request(app).get('/sitemap.xml');
    expect(sitemap.status).toBe(200);
    expect(sitemap.text).toContain('/countries');
  });

  it('activates clearly labeled Demo Mode when providers fail', async () => {
    const { app, sync } = buildTestEnvironment({ disableDemoDefault: true, providerShouldFail: true });
    await sync.syncAllEnabledProviders({ includeInitialMessages: true });

    const countries = await request(app).get('/api/countries');
    expect(countries.status).toBe(200);
    expect(countries.body.demoMode).toBe(true);
    expect(countries.body.countries.length).toBeGreaterThan(0);
    expect(countries.body.countries[0].hasDemoNumbers).toBe(true);
  });

  it('rejects invalid query payloads and blocks unauthorized admin access when Demo Mode is off', async () => {
    const { app } = buildTestEnvironment({ disableDemoDefault: true });

    const invalidQuery = await request(app).get('/api/numbers?page=invalid_page');
    expect(invalidQuery.status).toBe(400);

    const unauthDash = await request(app).get('/api/admin/dashboard');
    expect(unauthDash.status).toBe(401);

    const unauthSync = await request(app).post('/api/admin/sync');
    expect(unauthSync.status).toBe(401);

    const unauthDelete = await request(app).delete('/api/admin/messages/msg_123');
    expect(unauthDelete.status).toBe(401);
  });

  it('supports one-time admin bootstrap, login, CSRF enforcement, and admin operations when Demo Mode is off', async () => {
    const { app, sync } = buildTestEnvironment({ disableDemoDefault: true });
    await sync.syncAllEnabledProviders({ includeInitialMessages: true });

    const agent = request.agent(app);

    const bootRes = await agent
      .post('/api/admin/bootstrap')
      .send({ username: 'secadmin', password: 'StrongPassword#2026' });
    expect(bootRes.status).toBe(201);

    const secondBoot = await request(app)
      .post('/api/admin/bootstrap')
      .send({ username: 'attacker', password: 'AnotherPassword#2026' });
    expect(secondBoot.status).toBe(403);

    const csrfBlocked = await agent.post('/api/admin/sync').send({});
    expect(csrfBlocked.status).toBe(403);

    const syncOk = await agent
      .post('/api/admin/sync')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({});
    expect(syncOk.status).toBe(200);

    const providersRes = await agent.get('/api/admin/providers');
    const smsRiver = providersRes.body.providers.find((p: { slug: string }) => p.slug === 'smsriver');
    const enableRiver = await agent
      .patch(`/api/admin/providers/${smsRiver.id}`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ enabled: true });
    expect(enableRiver.status).toBe(422);

    const badLogin = await request(app)
      .post('/api/admin/login')
      .send({ username: 'secadmin', password: 'WrongPassword!' });
    expect(badLogin.status).toBe(401);

    const goodLogin = await request(app)
      .post('/api/admin/login')
      .send({ username: 'secadmin', password: 'StrongPassword#2026' });
    expect(goodLogin.status).toBe(200);
    expect(goodLogin.body.admin.passwordHash).toBeUndefined();
  });

  it('never grants anonymous Demo Admin access in production', async () => {
    const { app } = buildTestEnvironment();
    const previousNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const authStatus = await request(app).get('/api/admin/auth-status');
      expect(authStatus.status).toBe(200);
      expect(authStatus.body.authenticated).toBe(false);
      expect(authStatus.body.demoAdminMode).toBe(false);

      const dashboard = await request(app).get('/api/admin/dashboard');
      expect(dashboard.status).toBe(401);
    } finally {
      if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = previousNodeEnv;
    }
  });

});
