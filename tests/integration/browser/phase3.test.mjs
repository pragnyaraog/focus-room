import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { after, before, test } from 'node:test';
import { parseEnv } from 'node:util';
import { createClient } from '@supabase/supabase-js';
import { totp } from '../auth/totp-fixture.mjs';
import { assertLoginRedirect } from '../http/redirect-assertions.mjs';

const app = 'http://127.0.0.1:3000';
const api = 'http://127.0.0.1:54321';
assert.equal(process.env.FOCUSROOM_DB_TEST_AUTHORIZATION, 'isolated-local-fixtures-only');
assert.ok(process.env.FOCUSROOM_BROWSER_TOOLS, 'Set FOCUSROOM_BROWSER_TOOLS to the Playwright installation directory.');
const { chromium } = createRequire(resolve(process.env.FOCUSROOM_BROWSER_TOOLS, 'package.json'))('playwright');
const stage = process.env.FOCUSROOM_STAGE_DIR || join(homedir(), 'focusroom-phase2-stage');
const status = parseEnv(execFileSync('supabase', ['status', '--workdir', stage, '-o', 'env'], {
  encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
}));
const endpoint = new URL(status.API_URL || status.SUPABASE_URL || status.PROJECT_URL);
assert.ok(['http://localhost:54321/', api + '/'].includes(endpoint.href), 'Expected the isolated local gateway.');
const serviceKey = status.SERVICE_ROLE_KEY || status.SECRET_KEY;
assert.ok(serviceKey, 'Local service key unavailable.');
const admin = createClient(api, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

let browser;
before(async () => {
  browser = await chromium.launch({
    ignoreDefaultArgs: ['--disable-back-forward-cache'],
    args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
  });
});
after(async () => { await browser?.close(); });

async function useAccount(run, { enrollMfa = false } = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  let id;
  try {
    const email = `phase3-browser-${randomUUID()}@example.test`;
    const password = `Browser test ${randomUUID()}`;
    const fixture = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    assert.ok(!fixture.error && fixture.data.user, 'Could not create a local synthetic account.');
    id = fixture.data.user.id;
    if (enrollMfa) {
      const publishable = status.PUBLISHABLE_KEY || status.ANON_KEY;
      assert.ok(publishable, 'Local publishable key unavailable');
      const provider = createClient(api, publishable, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      assert.ok(!(await provider.auth.signInWithPassword({ email, password })).error, 'Fixture sign-in failed');
      try {
        const { data: factor, error } = await provider.auth.mfa.enroll({ factorType: 'totp' });
        assert.ok(!error && factor?.totp?.secret, 'Fixture TOTP enrollment failed');
        const verified = await provider.auth.mfa.challengeAndVerify({
          factorId: factor.id, code: totp(factor.totp.secret),
        });
        assert.ok(!verified.error, 'Fixture TOTP verification failed');
      } finally {
        assert.ok(!(await provider.auth.signOut({ scope: 'local' })).error, 'Fixture session sign-out failed');
      }
    }
    const page = await context.newPage();
    const diagnostics = [];
    const documents = new WeakMap();
    let current = { page, name: 'initial browser setup', checks: {} };
    const step = (tab, name, checks = {}) => { current = { page: tab, name, checks }; };
    let rejectedActions = 0;
    const injectOutage = () => page.route('**/dashboard', async (route) => {
      const request = route.request();
      if (request.method() === 'POST' && 'next-action' in request.headers()) {
        rejectedActions++;
        return route.abort('failed');
      }
      return route.continue();
    });
    context.on('requestfailed', (request) => {
      const target = new URL(request.url());
      if ([app, api].includes(target.origin)) {
        diagnostics.push(`${request.method()} ${target.origin}${target.pathname} ${request.failure()?.errorText}`);
      }
    });
    const fetchErrors = [];
    const browserErrors = [];
    const watchTab = (tab) => {
      const history = [];
      documents.set(tab, history);
      tab.on('response', (response) => {
        const request = response.request();
        if (request.resourceType() !== 'document' || !request.isNavigationRequest()) return;
        history.push(`${safeValue(new URL(response.url()).pathname)} ${response.status()}`);
        if (history.length > 12) history.shift();
      });
      tab.on('pageerror', (error) => {
        browserErrors.push(['Error', 'TypeError', 'ReferenceError', 'SyntaxError', 'RangeError'].includes(error.name)
          ? error.name : '<redacted error type>');
        if (/Failed to fetch|NetworkError/i.test(error.message)) fetchErrors.push(error.name);
      });
      tab.on('console', (message) => {
        if (message.type() === 'error' && /TypeError: Failed to fetch/.test(message.text())) fetchErrors.push('TypeError');
      });
    };
    context.on('page', watchTab);
    watchTab(page);
    const login = async (destination = '/dashboard') => {
      step(page, 'submit credentials and reach expected destination', {
        signInForm: page.getByRole('heading', { name: 'Sign in' }),
      });
      await page.goto(app + '/login');
      await page.getByLabel('Email address').fill(email);
      await page.locator('input[name=password]').fill(password);
      await page.getByRole('button', { name: 'Sign in', exact: true }).click();
      await page.waitForURL((url) => url.pathname === destination);
      if (destination === '/dashboard') await page.getByRole('heading', { name: /^Good / }).waitFor();
      return page.waitForLoadState('load');
    };
    try {
      await run({ page, context, login, step, fetchErrors, diagnostics,
        injectOutage,
        rejectedActions: () => rejectedActions });
    } catch (error) {
      const location = error.stack?.match(/phase3\.test\.mjs:\d+:\d+/)?.[0];
      const values = error.code === 'ERR_ASSERTION'
        ? ` Expected ${safeValue(error.expected)}, received ${safeValue(error.actual)}.` : '';
      const hint = error.message?.match(/net::ERR_[A-Z_]+|strict mode violation|interrupted by another navigation|Execution context was destroyed/i)?.[0];
      const pathname = safeValue(new URL(current.page.url()).pathname);
      const visible = await Promise.all(Object.entries(current.checks).map(async ([name, locator]) =>
        `${name}=${await locator.isVisible().catch(() => 'unavailable')}`));
      const requestFailures = diagnostics.slice(-10).join('; ') || 'none';
      const documentState = await current.page.locator('html').evaluate((root) => ({
        ready: document.readyState, visibility: document.visibilityState,
        hidden: getComputedStyle(root).visibility === 'hidden',
      }), undefined, { timeout: 1000 }).catch(() => null);
      const navigation = documents.get(current.page)?.join(' → ') || 'none';
      const sessionCookiePresent = await context.cookies(app)
        .then((cookies) => cookies.some(({ name }) => /^sb-.*-auth-token(?:\.\d+)?$/.test(name)))
        .catch(() => 'unavailable');
      const browserFailureTypes = browserErrors.slice(-10).join(', ') || 'none';
      throw new Error(`${current.name} at ${pathname} (${location || 'browser assertions'}): ${error.name}.${hint ? ' ' + hint + '.' : ''}${values} Visibility: ${visible.join(', ') || 'not applicable'}. Document state: ${JSON.stringify(documentState)}. Navigation responses: ${navigation}. Session cookie present: ${sessionCookiePresent}. Browser errors: ${browserFailureTypes}. Request failures: ${requestFailures}`);
    }
  } finally {
    await context.close();
    if (id) {
      const removed = await admin.auth.admin.deleteUser(id);
      assert.ok(!removed.error, 'Could not remove the synthetic account.');
    }
  }
}

async function assertSignedOut(page, step, name) {
  step(page, name + ' (expect login visible, protected content hidden)', {
    login: page.getByRole('heading', { name: 'Sign in' }),
    dashboard: page.getByRole('heading', { name: /^Good / }),
    security: page.getByRole('region', { name: 'Account security' }),
  });
  await page.waitForURL((url) => url.pathname === '/login');
  await page.getByRole('heading', { name: 'Sign in' }).waitFor();
  assert.equal(await page.getByRole('heading', { name: /^Good / }).isVisible(), false);
  assert.equal(await page.getByRole('region', { name: 'Account security' }).isVisible(), false);
}

test('login loads the dashboard, then profile-menu sign-out invalidates both tabs and browser back', { timeout: 120_000 }, async () => {
  await useAccount(async ({ page, context, login, step, diagnostics, fetchErrors }) => {
    await login();
    step(page, 'primary tab dashboard and authenticated cookie');
    await page.getByRole('heading', { name: 'Live Rooms' }).waitFor();
    const hasSessionCookie = async () => (await context.cookies(app))
      .some(({ name }) => /^sb-.*-auth-token(?:\.\d+)?$/.test(name));
    assert.equal(await hasSessionCookie(), true);
    const second = await context.newPage();
    step(second, 'second tab dashboard and interactive hydration');
    await second.goto(app + '/dashboard');
    await second.getByRole('heading', { name: /^Good / }).waitFor();
    const secondMenu = second.getByRole('button', { name: 'Profile menu' });
    await secondMenu.click();
    await second.getByRole('button', { name: 'Log out', exact: true }).waitFor();
    await secondMenu.click();
    const receiverNavigations = [];
    second.on('response', (response) => {
      if (response.request().resourceType() === 'document') {
        receiverNavigations.push({ path: new URL(response.url()).pathname, status: response.status() });
      }
    });
    step(page, 'reject forged logout and preserve session cookie');
    for (const headers of [{ Origin: 'https://example.invalid', 'Sec-Fetch-Site': 'cross-site' },
      { Origin: 'null' }, {}, { Origin: app, 'Sec-Fetch-Site': 'same-site' }]) {
      const forged = await context.request.post(app + '/auth/signout', { headers, maxRedirects: 0 });
      assert.equal(forged.status(), 403);
    }
    assert.equal(await hasSessionCookie(), true);
    step(page, 'authenticated client transition from Dashboard to Settings');
    const initialDocument = await page.evaluate(() => performance.timeOrigin);
    await page.getByRole('link', { name: 'Settings', exact: true }).click();
    await page.waitForURL(app + '/settings');
    await page.getByRole('heading', { name: 'Settings', exact: true }).waitFor();
    assert.equal(await page.evaluate(() => performance.timeOrigin), initialDocument);

    // Logout replaces the current history entry. Seed an earlier protected entry.
    step(page, 'seed protected Settings history entry');
    await page.goto(app + '/settings?security=1');
    await page.goto(app + '/dashboard');
    const logoutHeaders = await observeLogoutHeaders(page);
    await page.getByRole('button', { name: 'Profile menu' }).click();
    const item = page.getByRole('button', { name: 'Log out', exact: true });
    let failedRequests = 0;
    const rejectLogout = (route) => {
      failedRequests++;
      return route.fulfill({ status: 503, json: { error: 'signout_unavailable' } });
    };
    step(page, 'profile mouse logout failure stays inline', { logout: item });
    await page.route('**/auth/signout', rejectLogout);
    await item.click();
    await page.getByRole('alert').filter({ hasText: 'Could not confirm sign-out.' }).waitFor();
    assert.equal(failedRequests, 1);
    assert.equal(new URL(page.url()).pathname, '/dashboard');
    await page.unroute('**/auth/signout', rejectLogout);
    step(page, 'profile keyboard retry POST and response', { logout: item });
    let completedRequests = 0;
    page.on('request', (request) => {
      if (new URL(request.url()).pathname === '/auth/signout' && request.method() === 'POST') completedRequests++;
    });
    const previousSignal = await page.evaluate(() => localStorage.getItem('focusroom:sign-out'));
    const [logout] = await Promise.all([
      page.waitForResponse((response) => new URL(response.url()).pathname === '/auth/signout'),
      item.press('Enter'),
    ]);
    await assertLogoutResponse(logout, logoutHeaders);
    await assertSignedOut(page, step, 'primary tab logout redirect');
    step(page, 'logout publishes a new cross-tab notification');
    const published = await page.evaluate((prior) => {
      const signal = localStorage.getItem('focusroom:sign-out');
      return Boolean(signal && signal !== prior);
    }, previousSignal);
    assert.equal(published, true);
    step(second, 'second tab returns to foreground');
    await second.bringToFront();
    await assertSignedOut(second, step, 'second tab sign-out synchronization');
    assert.equal(receiverNavigations.filter(({ path, status }) => path === '/login' && status === 200).length, 1);
    assert.equal(receiverNavigations.filter(({ path }) => path === '/dashboard').length, 0);
    step(page, 'revoked cookie and protected API denial');
    assert.equal(completedRequests, 1);
    assert.equal(await hasSessionCookie(), false);
    const protectedApi = await context.request.post(app + '/api/room-ai', { data: {} });
    assert.equal(protectedApi.status(), 401);
    step(page, 'protected document 307 uses the canonical origin and preserves next');
    for (const path of ['/settings', '/dashboard', '/settings?security=1']) {
      const redirect = await context.request.get(app + path, {
        headers: { Accept: 'text/html', 'Sec-Fetch-Mode': 'navigate' }, maxRedirects: 0,
      });
      assert.equal(redirect.status(), 307);
      const locations = redirect.headersArray()
        .filter(({ name }) => name.toLowerCase() === 'location')
        .map(({ value }) => value);
      assertLoginRedirect(locations, app, path);
    }
    step(page, 'browser Back restores previous protected history entry');
    await page.bringToFront();
    await page.goBack({ waitUntil: 'commit' });
    await page.waitForURL((url) => url.origin === app && url.pathname === '/login' &&
      url.searchParams.get('next') === '/settings?security=1');
    await assertSignedOut(page, step, 'browser Back login after protected Settings');
    step(page, 'direct signed-out Dashboard request');
    await page.goto(app + '/dashboard');
    await assertSignedOut(page, step, 'direct Dashboard rejection');
    assert.equal(new URL(page.url()).origin, app);
    assert.equal(fetchErrors.length, 0);
    assert.deepEqual(diagnostics.filter((request) => /POST .*\/dashboard/.test(request) && !request.endsWith('ERR_ABORTED')), []);
  });
});

test('account security opens only the chosen panel and signs out from settings', { timeout: 120_000 }, async () => {
  await useAccount(async ({ page, login, step }) => {
    await login();
    await page.goto(app + '/settings?security=1');
    const security = page.getByRole('region', { name: 'Account security' });
    await security.getByRole('heading', { name: 'Account security' }).waitFor();
    const newPassword = security.getByLabel('New password', { exact: true });
    const openPanels = security.locator('details[name="account-security"][open]');
    step(page, 'Password panel closed initially', { newPassword });
    assert.equal(await newPassword.isVisible(), false);
    step(page, 'open Password panel and expose its labeled input', { newPassword });
    await security.locator('details[name="account-security"] > summary').filter({ has: page.getByText('Password', { exact: true }) }).click();
    await openPanels.filter({ has: page.getByText('Password', { exact: true }) }).waitFor();
    assert.equal(await openPanels.count(), 1);
    await newPassword.waitFor();
    assert.equal(await newPassword.getAttribute('type'), 'password');
    await security.getByRole('button', { name: 'Show new password', exact: true }).click();
    assert.equal(await newPassword.getAttribute('type'), 'text');
    await security.getByRole('button', { name: 'Hide new password', exact: true }).click();
    assert.equal(await newPassword.getAttribute('type'), 'password');
    step(page, 'MFA panel opens exclusively', { newPassword });
    await security.locator('summary').filter({ hasText: 'Two-factor authentication' }).click();
    await security.getByRole('button', { name: 'Set up authenticator' }).waitFor();
    assert.equal(await newPassword.isVisible(), false);
    assert.equal(await openPanels.count(), 1);
    step(page, 'Sessions panel initially shows no password field');
    await security.locator('summary').filter({ hasText: 'Manage sessions' }).click();
    assert.equal(await security.getByLabel('Current password').filter({ visible: true }).count(), 0);
    await security.getByLabel('Choose sessions to revoke').selectOption('others');
    await security.getByRole('button', { name: 'Sign out of other devices' }).waitFor();
    assert.equal(await openPanels.count(), 1);
    await security.getByRole('button', { name: 'Sign out', exact: true }).click();
    await assertSignedOut(page, step, 'Security settings sign-out redirect');
  });
});

test('notification transport failure leaves dashboard usable and sidebar sign-out works', { timeout: 120_000 }, async () => {
  await useAccount(async ({ page, login, step, injectOutage, rejectedActions, fetchErrors }) => {
    await login();
    step(page, 'notification transport outage and visible recovery state');
    await injectOutage();
    await page.reload();
    await page.getByRole('heading', { name: 'Live Rooms' }).waitFor();
    await page.getByRole('button', { name: /^Notifications/ }).click();
    await page.getByText('Notifications are temporarily unavailable.').waitFor();
    assert.ok(rejectedActions() > 0);
    assert.equal(fetchErrors.length, 0);
    await page.getByRole('button', { name: 'Sidebar account menu' }).click();
    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    await assertSignedOut(page, step, 'sidebar sign-out redirect');
  });
});


function safeValue(value) {
  if (value === undefined) return '<missing>';
  if (value === null || ['number', 'boolean'].includes(typeof value)) return JSON.stringify(value);
  if (Array.isArray(value) && !value.length) return '[]';
  const allowed = [app, 'same-origin', 'same-site', 'cross-site', 'none', 'cors', 'navigate',
    'null', 'no-referrer', '/dashboard', '/mfa', '/login', '/settings', '/auth/signout', '/verify-email', '/reset-password', 'blank', 'mfa', 'POST', 'password', 'text'];
  return allowed.includes(value) ? JSON.stringify(value) : '<redacted>';
}

async function observeLogoutHeaders(page) {
  const session = await page.context().newCDPSession(page);
  const requests = [];
  const headers = new Map();
  session.on('Network.requestWillBeSent', ({ requestId, request }) => {
    if (request.url === app + '/auth/signout' && request.method === 'POST') requests.push(requestId);
  });
  session.on('Network.requestWillBeSentExtraInfo', ({ requestId, headers: raw }) => {
    headers.set(requestId, Object.fromEntries(Object.entries(raw)
      .map(([name, value]) => [name.toLowerCase(), value])
      .filter(([name]) => ['origin', 'sec-fetch-site', 'sec-fetch-mode', 'referer'].includes(name))));
  });
  await session.send('Network.enable');
  return async () => {
    const id = requests.at(-1);
    for (let attempt = 0; attempt < 50 && !headers.has(id); attempt++) await delay(20);
    assert.ok(headers.has(id), 'Chromium did not report the logout request headers');
    return headers.get(id);
  };
}

async function assertLogoutResponse(response, logoutHeaders) {
  assert.equal(response.status(), 204);
  assert.equal(response.request().method(), 'POST');
  const headers = await logoutHeaders();
  assert.equal(headers.origin, app);
  assert.equal(headers['sec-fetch-site'], 'same-origin');
  assert.equal(headers['sec-fetch-mode'], 'cors');
  assert.equal(headers.referer, undefined);
}

test('MFA uses logout under no-referrer and shows a failure without leaving the page', { timeout: 120_000 }, async () => {
  await useAccount(async ({ page, login, step }) => {
    const challenge = page.getByRole('heading', { name: 'Verify your authenticator' });
    const control = page.getByRole('button', { name: 'Sign out of this device' });
    await login('/mfa');
    step(page, 'enrolled user reaches AAL1 challenge', { challenge, control });
    await challenge.waitFor();
    await page.getByLabel('Authenticator code', { exact: true }).waitFor();
    const protectedApi = await page.request.post(app + '/api/room-ai', { data: {} });
    assert.equal(protectedApi.status(), 403);
    assert.equal((await protectedApi.json()).error, 'mfa');
    const logoutHeaders = await observeLogoutHeaders(page);
    const mfa = await page.goto(app + '/mfa');
    assert.equal(await mfa.headerValue('referrer-policy'), 'no-referrer');

    step(page, 'native opaque-origin POST is rejected and its navigation completes');
    await page.evaluate(() => {
      const form = document.createElement('form');
      form.method = 'POST';
      form.action = '/auth/signout';
      const button = document.createElement('button');
      button.textContent = 'Submit synthetic native logout';
      form.append(button);
      document.body.append(form);
    });
    const [native] = await Promise.all([
      page.waitForResponse((response) => new URL(response.url()).pathname === '/auth/signout'),
      page.waitForURL((url) => url.pathname === '/auth/signout', { waitUntil: 'load' }),
      page.getByRole('button', { name: 'Submit synthetic native logout' }).click(),
    ]);
    assert.equal(native.status(), 403);
    const headers = await logoutHeaders();
    assert.equal(headers.origin, 'null');
    assert.equal(headers['sec-fetch-site'], 'same-origin');
    assert.equal(headers['sec-fetch-mode'], 'navigate');

    step(page, 'return to the MFA challenge after completed rejection', { challenge, control });
    await page.goto(app + '/mfa');
    await challenge.waitFor();
    step(page, 'MFA duplicate submission and inline failure', { challenge, control });
    let requests = 0;
    const simulateFailure = (route) => {
      requests++;
      return route.fulfill({ status: 503, json: { error: 'signout_unavailable' } });
    };
    await page.route('**/auth/signout', simulateFailure);
    await control.evaluate((button) => { button.click(); button.click(); });
    await page.getByRole('alert').filter({ hasText: 'Could not confirm sign-out.' }).waitFor();
    assert.equal(requests, 1);
    assert.equal(new URL(page.url()).pathname, '/mfa');
    await page.unroute('**/auth/signout', simulateFailure);

    step(page, 'MFA retry returns a successful same-origin POST', { challenge, control });
    const [logout] = await Promise.all([
      page.waitForResponse((response) => new URL(response.url()).pathname === '/auth/signout'),
      control.click(),
    ]);
    await assertLogoutResponse(logout, logoutHeaders);
    await assertSignedOut(page, step, 'MFA sign-out retry redirect');
  }, { enrollMfa: true });
});

test('dashboard bento layout stays within desktop and mobile viewports', { timeout: 60000 }, async () => {
  await useAccount(async ({ page }) => {
    await page.goto(app + '/dashboard');
    await page.getByRole('heading', { level: 1 }).waitFor();
    const desktop = await page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      viewport: innerWidth,
      main: document.querySelector('main')?.getBoundingClientRect().width,
    }));
    assert.ok(desktop.width <= desktop.viewport, JSON.stringify(desktop));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload();
    await page.getByRole('heading', { level: 1 }).waitFor();
    const mobile = await page.evaluate(() => ({ width: document.documentElement.scrollWidth, viewport: innerWidth }));
    assert.ok(mobile.width <= mobile.viewport, JSON.stringify(mobile));
    const menu = page.getByRole('button', { name: 'Open navigation' });
    await menu.click();
    await page.getByRole('dialog', { name: 'Main navigation' }).waitFor();
    await page.getByRole('button', { name: 'Close navigation' }).click();
    assert.equal(await page.getByRole('button', { name: 'Open navigation' }).getAttribute('aria-expanded'), 'false');
  }, { enrollMfa: false });
});
