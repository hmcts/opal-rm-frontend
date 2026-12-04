const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { cp, mkdtemp, readFile, rm, writeFile } = require('node:fs/promises');
const { get } = require('node:http');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const { createInterface } = require('node:readline');
const { text } = require('node:stream/consumers');
const { test } = require('node:test');

const repo = resolve(__dirname, '..');
const scriptUrl = 'https://example.dynatrace.com/agent.js';
const prerenderMarker = 'ng-server-context="ssg"';

async function renderHome(t, enabled, configuredUrl, prerendered = false) {
  const directory = await mkdtemp(join(tmpdir(), 'opal-ssr-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const socketPath = join(directory, 'http.sock');
  if (prerendered) {
    const browser = 'dist/opal-rm-frontend/browser';
    const fixture = join(directory, browser);
    await cp(join(repo, browser), fixture, { recursive: true });
    const index = join(fixture, 'index.html');
    const template = await readFile(index, 'utf8');
    await writeFile(join(fixture, 'index.original.html'), template);
    await writeFile(index, template.replace('<app-root>', `<app-root ${prerenderMarker}>`));
  }
  const server = spawn(process.execPath, [join(repo, 'dist/opal-rm-frontend/server/main.js')], {
    cwd: prerendered ? directory : repo,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      NODE_CONFIG_DIR: join(repo, 'config'),
      LOG_LEVEL: 'INFO',
      PORT: socketPath,
      FEATURES_REDIS_ENABLED: 'false',
      FEATURES_SSO_ENABLED: 'false',
      FEATURES_LAUNCH_DARKLY_ENABLED: 'false',
      FEATURES_APP_INSIGHTS_ENABLED: 'false',
      DYNATRACE_ENABLED: enabled,
      DYNATRACE_SCRIPT_URL: configuredUrl,
    },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const closed = once(server, 'close');
  t.after(async () => {
    server.kill();
    await closed;
  });
  const output = createInterface({ input: server.stdout, signal: t.signal });
  let listening = false;
  for await (const line of output) {
    if (line.includes('Server listening on')) {
      listening = true;
      break;
    }
  }
  assert.ok(listening, 'SSR server did not start. Run yarn build:ssr before this test.');

  const request = get({ socketPath, path: '/', headers: { Host: 'localhost' }, signal: t.signal });
  const [response] = await once(request, 'response');
  assert.equal(response.statusCode, 200);
  return text(response);
}

test('renders exactly one async Dynatrace script in the head when enabled', { timeout: 15_000 }, async (t) => {
  const html = await renderHome(t, 'true', scriptUrl);
  const head = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1] ?? '';
  const script = head.match(/<script\b[^>]*src="https:\/\/example\.dynatrace\.com\/agent\.js"[^>]*>/)?.[0];
  assert.ok(script, 'Expected the configured Dynatrace script in the head');
  assert.match(script, /\basync(?:\s|=|>)/);
  assert.match(script, /\bcrossorigin="anonymous"/);
  assert.equal(html.split(scriptUrl).length - 1, 1);
});

test('omits the Dynatrace script when the flag defaults to off', { timeout: 15_000 }, async (t) => {
  assert.ok(!(await renderHome(t, undefined, scriptUrl)).includes(scriptUrl));
});

test('omits the Dynatrace script when enabled without a URL', { timeout: 15_000 }, async (t) => {
  assert.doesNotMatch(await renderHome(t, 'true', undefined), /<script\b[^>]*src="[^"\s]*\.dynatrace\.com\//i);
});

test('omits a Dynatrace script URL outside the allowed domain', { timeout: 15_000 }, async (t) => {
  const invalidUrl = 'https://example.test/agent.js';
  assert.ok(!(await renderHome(t, 'true', invalidUrl)).includes(invalidUrl));
});

test('serves the prerendered page with Dynatrace off', { timeout: 15_000 }, async (t) => {
  const html = await renderHome(t, 'false', scriptUrl, true);
  assert.ok(html.includes(prerenderMarker));
  assert.ok(!html.includes(scriptUrl));
});

test('renders the Dynatrace script on a route with a prerendered page when enabled', { timeout: 15_000 }, async (t) => {
  const html = await renderHome(t, 'true', scriptUrl, true);
  assert.ok(html.includes(scriptUrl));
  assert.ok(!html.includes(prerenderMarker));
});
