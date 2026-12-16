const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');

test('functional Zephyr runs forward serial mode and publish even after a test failure', (t) => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'rm-zephyr-functional-'));
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }));
  const { packageManager, scripts } = require('../package.json');
  const fixture = {
    packageManager,
    scripts: {
      'zephyr:test:functional': scripts['zephyr:test:functional'],
      'test:functional': 'echo "$@" && exit 7',
      'zephyr:cucumber:functional:jira-execute': 'echo publish',
    },
  };
  fs.writeFileSync(path.join(temp, 'package.json'), JSON.stringify(fixture));
  const options = { cwd: temp, encoding: 'utf8', env: { ...process.env, YARN_ENABLE_NETWORK: 'false' } };
  execFileSync('corepack', ['yarn', 'install', '--no-immutable'], options);

  for (const args of [[], ['--serial']]) {
    const result = spawnSync('corepack', ['yarn', 'zephyr:test:functional', ...args], options);
    assert.ifError(result.error);
    assert.equal(result.status, 7, result.stdout + result.stderr);
    assert.deepEqual(result.stdout.trim().split(/\r?\n/), [['--reset', ...args].join(' '), 'publish']);
  }
});

test('Zephyr v2 receives the RM Cloud configuration and its exit status reaches the caller', (t) => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'rm-zephyr-'));
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }));
  const capture = path.join(temp, 'args.json');
  fs.writeFileSync(
    path.join(temp, 'java'),
    [
      '#!/usr/bin/env node',
      "require('node:fs').writeFileSync(process.env.CAPTURE, JSON.stringify(process.argv.slice(2)));",
      'process.exitCode = Number(process.env.JAVA_EXIT);',
    ].join('\n'),
    { mode: 0o755 },
  );

  const projectRoot = path.resolve(__dirname, '..');
  for (const [javaOnPath, exitCode] of [
    [true, 0],
    [true, 23],
    [false, 1],
  ]) {
    const report = path.join(temp, 'cucumber-report.json');
    const result = spawnSync(
      process.execPath,
      [
        '--import',
        'tsx',
        'scripts/run-zephyr.ts',
        '--action-type=CREATE_EXECUTION',
        '--process-type=CUCUMBER_JSON_REPORT',
        `--report-path=${report}`,
      ],
      {
        cwd: projectRoot,
        encoding: 'utf8',
        env: {
          PATH: javaOnPath
            ? [temp, path.dirname(process.execPath)].join(path.delimiter)
            : path.dirname(process.execPath),
          CAPTURE: capture,
          JAVA_EXIT: String(exitCode),
          JIRA_AUTH_TOKEN: 'fixture-jira-token',
          JIRA_ACCOUNT_ID: 'fixture-jira-account',
          JIRA_ACCOUNT_EMAIL: 'fixture@example.invalid',
          ZEPHYR_ACCESS_KEY: 'fixture-access',
          ZEPHYR_SECRET_KEY: 'fixture-secret',
          ZEPHYR_ACCOUNT_ID: 'fixture-zephyr-account',
          SUCCESS_STATUS_ID: '4',
          FAILED_STATUS_ID: '2',
        },
      },
    );
    assert.ifError(result.error);
    assert.equal(result.status, exitCode, result.stderr);
    assert.doesNotMatch(result.stdout + result.stderr, /fixture-(jira|secret|access|zephyr)|fixture@example/);
    if (!javaOnPath) {
      assert.match(result.stderr, /could not start Zephyr automation/i);
      continue;
    }
    const [jarFlag, jar, ...args] = JSON.parse(fs.readFileSync(capture, 'utf8'));
    assert.equal(jarFlag, '-jar');
    assert.equal(jar, path.join(projectRoot, 'lib', 'uk.gov.hmcts-zephyr-automation-independent.jar'));
    assert.deepEqual(Object.fromEntries(args.map((arg) => arg.split('='))), {
      'action-type': 'CREATE_EXECUTION',
      'process-type': 'CUCUMBER_JSON_REPORT',
      'base-path': projectRoot,
      'report-path': report,
      'github-repo-base-src-dir': 'https://github.com/hmcts/opal-rm-frontend/tree/master',
      'jira-base-url': 'https://api.atlassian.com/ex/jira/d4472f2d-5525-4dc9-8d92-04e5433d9947/rest/api/3',
      'jira-project-id': '10013',
      'jira-auth-token': 'fixture-jira-token',
      'jira-default-user-id': 'fixture-jira-account',
      'jira-auth-username': 'fixture@example.invalid',
      'jira-default-components': 'opal-rm-frontend',
      'execution-attach-evidence': 'true',
      'success-status-id': '4',
      'failed-status-id': '2',
      'zephyr-access-key': 'fixture-access',
      'zephyr-secret-key': 'fixture-secret',
      'zephyr-account-id': 'fixture-zephyr-account',
    });
  }
});
