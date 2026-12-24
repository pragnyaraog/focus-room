import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { openFixtures, ok } from '../collaboration/fixtures.mjs';

const invalidSignature = 'The file does not have a valid PDF signature.';
const messages = new Set([
  invalidSignature,
  'Select a non-empty PDF or UTF-8 text file of at most 10 MiB with a safe filename.',
  'Sign in to upload a document.',
  'The upload operation failed. Check unfinished uploads before trying again.',
  'Upload could not be confirmed. Check unfinished uploads or select the file again.',
  'Sign in again or retry if the connection timed out.',
  'Select a PDF or plain text file from your own uploads.',
  'Could not verify the uploaded file. It may have been removed.',
  'Could not start document indexing. Check access or retry the same upload.',
  'Could not start document indexing.',
  'This upload is already processing. Check again shortly.',
  'Usage controls are temporarily unavailable.',
  'Usage limit reached. Try again later.',
  'Could not download the uploaded file. Retry the same upload.',
  'Select a non-empty file of at most 10 MiB.',
  'Document processing is busy. Retry the same upload shortly.',
  'Document extraction timed out. Try a smaller file.',
  'Document processing timed out. Retry or split the file.',
  'Document indexing did not complete. Retry the same upload.',
  'Indexing status could not be confirmed. Check the same upload again shortly.',
  'Could not confirm indexing. Retry the same upload.',
  'Could not check unfinished uploads.',
  'Removal could not be confirmed. Check unfinished uploads or retry removal.',
  'Uploading...', 'Processing...', 'Ready', 'No unfinished uploads.',
]);

function endpoint(request) {
  const { origin, pathname } = new URL(request.url());
  if (origin === 'http://127.0.0.1:3000' && ['/login', '/dashboard', '/doubt-solver'].includes(pathname)) {
    return request.method() === 'POST' ? pathname + ' action' : pathname;
  }
  if (origin === 'http://127.0.0.1:54321') {
    if (pathname.startsWith('/storage/v1/object/')) return 'Supabase Storage';
    if (pathname.startsWith('/auth/v1/')) return 'Supabase Auth';
  }
  return null;
}

function errorCategory(message) {
  const network = message.match(/(?:net::)?ERR_(?:ABORTED|FAILED|CONNECTION_REFUSED|CONNECTION_RESET|TIMED_OUT|BLOCKED_BY_CLIENT)\b/);
  if (network) return network[0];
  const http = message.match(/server responded with a status of ([45]\d{2})\b/i);
  if (http) return 'HTTP ' + http[1];
  if (/\bCORS policy\b/.test(message)) return 'CORS policy error';
  if (/\bMinified React error\b/.test(message)) return 'React runtime error';
  return 'Unrecognized error (details omitted)';
}

function observeBrowser(page) {
  const responses = [];
  const consoleErrors = [];
  const failedRequests = [];
  const record = (entries, entry) => {
    if (entries.length >= 40) entries.shift();
    entries.push(entry);
  };
  page.on('response', (response) => {
    const request = response.request();
    const route = endpoint(request);
    if (route) record(responses, { endpoint: route, method: request.method(), status: response.status() });
  });
  page.on('requestfailed', (request) => {
    const route = endpoint(request);
    if (route) record(failedRequests, {
      endpoint: route, method: request.method(), error: errorCategory(request.failure()?.errorText ?? ''),
    });
  });
  page.on('console', (message) => {
    if (message.type() === 'error') record(consoleErrors, errorCategory(message.text()));
  });
  page.on('pageerror', (error) => record(consoleErrors, errorCategory(error.message)));
  return { responses, consoleErrors, failedRequests };
}

async function failureState(page, user) {
  const safeText = (text) => messages.has(text) ? text : 'Unrecognized visible message (details omitted)';
  const alerts = (await page.getByRole('alert').allTextContents()).map((text) => safeText(text.trim()));
  const attachment = page.getByText('synthetic-invalid.pdf', { exact: true }).locator('..');
  const statuses = await attachment.getByRole('status').allTextContents();
  const errors = await attachment.getByRole('alert').allTextContents();
  const recovery = await user.client.rpc('list_focusroom_unfinished_uploads')
    .abortSignal(AbortSignal.timeout(2500));
  const allowedStates = new Set(['uploaded', 'processing', 'failed', 'ready']);
  return {
    alerts,
    attachment: errors.length ? 'failed' : statuses.length ? safeText(statuses[0].trim()) : 'absent',
    attachmentErrors: errors.map((text) => safeText(text.trim())),
    persistedUploadStates: recovery.error ? 'unavailable'
      : (recovery.data ?? []).map(({ status }) => allowedStates.has(status) ? status : 'unknown'),
    expectedDocumentReservationUnits: 0,
  };
}

test('invalid PDF remains recoverable and cleanup failure keeps the attachment', { timeout: 60000 }, async (t) => {
  const directory = process.env.FOCUSROOM_BROWSER_TOOLS;
  if (!directory) throw new Error('Set FOCUSROOM_BROWSER_TOOLS to the isolated Playwright directory.');
  const { chromium } = createRequire(resolve(directory, 'package.json'))('playwright');
  const fx = openFixtures();
  const user = await fx.user('Document browser fixture');
  let browser;
  let page;
  let traffic;
  let stage = 'launch';
  try {
    browser = await chromium.launch();
    page = await browser.newPage();
    traffic = observeBrowser(page);
    stage = 'sign in';
    await page.goto('http://127.0.0.1:3000/login');
    await page.getByLabel('Email address', { exact: true }).fill(user.email);
    await page.getByLabel('Password', { exact: true }).fill(user.password);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.waitForURL('**/dashboard');
    await page.goto('http://127.0.0.1:3000/doubt-solver');
    stage = 'verify the Doubt Solver is interactive';
    await page.getByRole('button', { name: 'Check unfinished uploads' }).click();
    await page.getByText('No unfinished uploads.', { exact: true }).waitFor();
    stage = 'upload and validate invalid PDF';
    await page.locator('input[type=file]').setInputFiles({
      name: 'synthetic-invalid.pdf', mimeType: 'application/pdf', buffer: Buffer.from('invalid PDF signature'),
    });
    await page.getByText(invalidSignature, { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Retry indexing' }).waitFor();

    stage = 'simulate cleanup failure';
    const storageDelete = 'http://127.0.0.1:54321/storage/v1/object/documents';
    await page.route(storageDelete, route => route.request().method() === 'DELETE'
      ? route.fulfill({ status: 503, json: { message: 'synthetic cleanup failure' },
        headers: { 'access-control-allow-origin': 'http://127.0.0.1:3000' } })
      : route.continue());
    await page.getByRole('button', { name: 'Remove attachment' }).click();
    await page.getByText(/Removal could not be confirmed/).waitFor();
    await page.unroute(storageDelete);

    stage = 'recover and remove failed upload';
    await page.reload();
    await page.getByRole('button', { name: 'Check unfinished uploads' }).click();
    await page.getByText('synthetic-invalid.pdf · failed', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Remove upload' }).click();
    await page.getByText('No unfinished uploads.').waitFor();
  } catch (error) {
    let state;
    if (page) {
      try {
        state = await failureState(page, user);
      } catch {
        state = 'Unavailable';
      }
    }
    t.diagnostic(JSON.stringify({ stage, state, ...traffic }));
    throw error;
  } finally {
    try {
      await browser?.close();
      const bucket = user.client.storage.from('documents');
      const objects = ok(await bucket.list(user.id));
      if (objects.length) ok(await bucket.remove(objects.map(({ name }) => user.id + '/' + name)));
    } finally {
      await fx.cleanup();
    }
  }
});
