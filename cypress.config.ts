import { defineConfig } from 'cypress';
import createBundler from '@bahmutov/cypress-esbuild-preprocessor';
import { createEsbuildPlugin } from '@badeball/cypress-cucumber-preprocessor/esbuild';
import { applyExtendedTestSelection } from '@hmcts/opal-frontend-common-cypress';
import { mergeZephyrReports, cleanZephyrReports } from '@hmcts/zephyr-automation-nodejs';
import TsconfigPathsPlugin from 'tsconfig-paths-webpack-plugin';
import { createHash } from 'node:crypto';
import { linkSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import * as path from 'node:path';
import {
  addCucumberPreprocessorPlugin,
  afterRunHandler,
  afterScreenshotHandler,
  afterSpecHandler,
  beforeRunHandler,
} from '@badeball/cypress-cucumber-preprocessor';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const webpackPreprocessor = require('@cypress/webpack-preprocessor');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { resetExecutionResults, recordExecutionResults } = require('./scripts/cypress-execution-report.cjs');

interface IAngularWorkspaceProjectBuildOptions {
  tsConfig?: string;
  assets?: unknown[];
  styles?: string[];
  stylePreprocessorOptions?: {
    includePaths?: string[];
  };
  scripts?: string[];
  allowedCommonJsDependencies?: string[];
  inlineStyleLanguage?: string;
  [key: string]: unknown;
}

interface IAngularWorkspaceProject {
  root?: string;
  sourceRoot: string;
  architect: {
    build: {
      options: IAngularWorkspaceProjectBuildOptions;
      configurations?: {
        development?: Record<string, unknown>;
      };
    };
  };
}

interface IAngularWorkspaceConfig {
  projects: Record<string, IAngularWorkspaceProject>;
}

const e2eTsconfigPath = path.resolve(__dirname, 'e2e.tsconfig.json');
const componentTsconfigPath = path.resolve(__dirname, 'cypress/tsconfig.json');
const componentStylesPath = path.resolve(__dirname, 'cypress/support/component-styles.scss');
const angularWorkspace = JSON.parse(
  readFileSync(path.resolve(__dirname, 'angular.json'), 'utf8'),
) as IAngularWorkspaceConfig;
const angularProject = angularWorkspace.projects['opal-rm-frontend'];
const resolveBrowserToRun = (): string => (process.env.BROWSER_TO_RUN || 'edge').trim().toLowerCase();
const resolvedBrowserToRun = resolveBrowserToRun();

const componentProjectConfig = {
  root: angularProject.root || '.',
  sourceRoot: angularProject.sourceRoot,
  buildOptions: {
    ...angularProject.architect.build.options,
    ...(angularProject.architect.build.configurations?.development || {}),
    styles: [path.relative(__dirname, componentStylesPath)],
  },
};

function setupBrowserLaunch(on: Cypress.PluginEvents): void {
  on('before:browser:launch', (browser: Cypress.Browser, launchOptions: Cypress.BeforeBrowserLaunchOptions) => {
    const width = 3640;
    const height = 2560;

    if (browser.family === 'chromium') {
      // Cypress 15 relies on unload to reinstall window:confirm after page transitions.
      // Preserve existing Chromium flags while opting out of Chrome's unload deprecation.
      const disabledFeaturesIndex = launchOptions.args.findIndex((arg) => arg.startsWith('--disable-features='));
      if (disabledFeaturesIndex === -1) {
        launchOptions.args.push('--disable-features=DeprecateUnload');
      } else {
        launchOptions.args[disabledFeaturesIndex] += ',DeprecateUnload';
      }
    }

    if (browser.name === 'chrome' && browser.isHeadless) {
      launchOptions.args = [
        ...(launchOptions.args ?? []),
        `--window-size=${width},${height}`,
        '--force-device-scale-factor=1',
      ];
    }

    if (browser.name === 'electron' && browser.isHeadless) {
      launchOptions.preferences = {
        ...launchOptions.preferences,
        width,
        height,
      } as typeof launchOptions.preferences;
    }

    if (browser.name === 'firefox' && browser.isHeadless) {
      launchOptions.args = [...(launchOptions.args ?? []), `--width=${width}`, `--height=${height}`];
    }

    return launchOptions;
  });
}

async function setupE2eNodeEvents(
  on: Cypress.PluginEvents,
  config: Cypress.PluginConfigOptions,
): Promise<Cypress.PluginConfigOptions> {
  applyExtendedTestSelection(config);
  // Cucumber v26 reads lowercase tags; retain the runner and Jenkins TAGS contract.
  config.env.tags = config.env.tags ?? config.env.TAGS;

  const useFunctionalBundler = process.env.TEST_STAGE === 'functional' && config.isTextTerminal;
  const worker = process.env.CYPRESS_THREAD;
  const workerFolder = useFunctionalBundler && worker && /^\d+$/.test(worker) ? `worker-${worker}` : undefined;
  if (workerFolder && typeof config.screenshotsFolder === 'string' && config.screenshotsFolder) {
    // Each Cypress process clears its screenshots folder at startup.
    const root = path.resolve(config.projectRoot, config.screenshotsFolder);
    config.screenshotsFolder = path.join(root, workerFolder);
    const markers = process.env.OPAL_FUNCTIONAL_SCREENSHOT_WORKERS;
    const screenshotsBase = path.resolve(config.projectRoot, 'functional-output', 'screenshots');
    const relative = path.relative(screenshotsBase, root);
    if (
      markers &&
      config.trashAssetsBeforeRuns &&
      relative &&
      !relative.startsWith('..') &&
      !path.isAbsolute(relative)
    ) {
      const marker = path.join(markers, workerFolder);
      writeFileSync(marker + '.tmp', config.screenshotsFolder);
      renameSync(marker + '.tmp', marker);
    }
  }

  await addCucumberPreprocessorPlugin(on, config, {
    omitAfterScreenshotHandler: true,
    omitAfterSpecHandler: true,
  });

  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { plugin: cypressGrepPlugin } = require('@cypress/grep/plugin');
  cypressGrepPlugin(config);

  const createWebpackPreprocessor = () =>
    webpackPreprocessor({
      webpackOptions: {
        devtool: 'eval',
        resolve: {
          extensions: ['.ts', '.js'],
          plugins: [
            new TsconfigPathsPlugin({
              configFile: e2eTsconfigPath,
            }),
          ],
        },
        module: {
          rules: [
            {
              test: /\.ts$/,
              exclude: [/node_modules/],
              use: [
                {
                  loader: 'ts-loader',
                  options: {
                    context: __dirname,
                    configFile: e2eTsconfigPath,
                    transpileOnly: true,
                    compilerOptions: {
                      rootDir: __dirname,
                      sourceMap: false,
                      inlineSourceMap: false,
                      inlineSources: false,
                    },
                  },
                },
              ],
            },
            {
              test: /\.feature$/,
              include: [/cypress\/e2e/],
              use: [
                {
                  loader: '@badeball/cypress-cucumber-preprocessor/webpack',
                  options: config,
                },
              ],
            },
          ],
        },
      },
    });

  const preprocess = useFunctionalBundler
    ? createBundler({
        absWorkingDir: config.projectRoot,
        tsconfig: e2eTsconfigPath,
        target: 'es2022',
        plugins: [createEsbuildPlugin(config, { prettySourceMap: true })],
      })
    : createWebpackPreprocessor();

  on('file:preprocessor', (file) => {
    if (workerFolder) {
      // Workers bundle the same support file. Give each source-map writer its own directory.
      file.outputPath = path.join(path.dirname(file.outputPath), workerFolder, path.basename(file.outputPath));
    }
    return preprocess(file);
  });

  setupBrowserLaunch(on);

  on('before:run', async () => {
    resetExecutionResults(config.env.messagesOutput);
    await beforeRunHandler(config);
  });

  on('after:run', async (results) => {
    await afterRunHandler(config, results);
  });

  on('after:spec', async (spec, results) => {
    recordExecutionResults(config.env.messagesOutput, spec, results);
    await afterSpecHandler(config, spec, results);
  });

  on('after:screenshot', async (details) => {
    if (!details?.testFailure) {
      return details;
    }

    return afterScreenshotHandler(config, details);
  });

  on('task', {
    'contentDigest:sha512Base64': (payload: unknown) => {
      if (typeof payload !== 'string') {
        throw new TypeError('contentDigest:sha512Base64 expects a string payload');
      }

      return createHash('sha512').update(payload, 'utf8').digest('base64');
    },
  });

  if (process.env.TEST_MODE === 'OPAL') {
    const baseOutputDir = `${process.env.TEST_STAGE}-output/prod/${resolveBrowserToRun()}`;
    config.env.messagesOutput = `${baseOutputDir}/cucumber/${process.env.TEST_MODE}-report-${process.env.CYPRESS_THREAD}.ndjson`;
  } else if (process.env.TEST_MODE === 'LEGACY') {
    config.env.messagesOutput =
      `${process.env.TEST_STAGE}-output/prod/${resolveBrowserToRun()}/legacy/cucumber/` +
      `${process.env.TEST_MODE}-report-${process.env.CYPRESS_THREAD}.ndjson`;
  }

  return config;
}

export default defineConfig({
  viewportWidth: 2560,
  viewportHeight: 2560,
  reporter: 'junit',
  screenshotsFolder: `functional-output/screenshots/${resolvedBrowserToRun}`,
  experimentalModifyObstructiveThirdPartyCode: true,
  chromeWebSecurity: false,

  env: {
    CYPRESS_TEST_EMAIL: process.env.OPAL_TEST_USER_EMAIL,
    CYPRESS_TEST_PASSWORD: process.env.OPAL_TEST_USER_PASSWORD,
    TEST_MODE: process.env.TEST_MODE || 'OPAL',
    TAGS: process.env.TAGS || 'not @skip and not @R1CRmCreateCaseFilesOff and not @R1CRmAccountDetailsOff',
    omitFiltered: true,
    filterSpecs: true,
  },

  e2e: {
    baseUrl: process.env.TEST_URL || 'http://localhost:5000',
    specPattern: 'cypress/e2e/**/*.feature',
    supportFile: 'cypress/support/e2e.ts',
    retries: { runMode: 1, openMode: 0 },
    setupNodeEvents: setupE2eNodeEvents,
  },

  component: {
    specPattern: 'cypress/component/**/*.cy.ts',
    supportFile: 'cypress/support/component.ts',
    indexHtmlFile: 'cypress/support/component-index.html',
    reporter: 'cypress-multi-reporters',
    reporterOptions: {
      reporterEnabled:
        'cypress-mochawesome-reporter, mocha-junit-reporter, @hmcts/zephyr-automation-nodejs/cypress/ZephyrReporter',
      mochaJunitReporterReporterOptions: {
        mochaFile: `functional-output/component/${resolvedBrowserToRun}/junit/component-test-output-[hash].xml`,
        toConsole: false,
      },
      cypressMochawesomeReporterReporterOptions: {
        reportDir: `functional-output/component/${resolvedBrowserToRun}/json`,
        overwrite: false,
        html: false,
        json: true,
      },
    },
    devServer: {
      framework: 'angular',
      bundler: 'webpack',
      options: {
        projectConfig: componentProjectConfig,
      },
      webpackConfig: {
        optimization: {
          // Keep module references stable as incremental component compilation changes the spec graph.
          moduleIds: 'named',
        },
        devServer: {
          port: Number(`809${process.env.CYPRESS_THREAD || '0'}`),
        },
        resolve: {
          extensions: ['.ts', '.js'],
          alias: {
            '../../src/assets/images/govuk-crest.svg': path.resolve(
              __dirname,
              'node_modules/govuk-frontend/dist/govuk/assets/images/govuk-crest.svg',
            ),
            '../../src/assets/images': path.resolve(
              __dirname,
              'node_modules/@ministryofjustice/frontend/moj/assets/images',
            ),
            '../../src/assets/fonts': path.resolve(__dirname, 'node_modules/govuk-frontend/dist/govuk/assets/fonts'),
          },
          plugins: [
            new TsconfigPathsPlugin({
              configFile: componentTsconfigPath,
              baseUrl: __dirname,
            }),
          ],
        },
      },
    },
    setupNodeEvents(on, config) {
      applyExtendedTestSelection(config);
      setupBrowserLaunch(on);
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { plugin: cypressGrepPlugin } = require('@cypress/grep/plugin');
      cypressGrepPlugin(config);

      const worker = process.env.CYPRESS_THREAD;
      const runDirectory = process.env.OPAL_COMPONENT_RUN_DIR;
      if (config.isTextTerminal && runDirectory && worker && /^[1-9]\d*$/.test(worker)) {
        // The CI parent clears the shared evidence directories and merges reports once all workers exit.
        config.trashAssetsBeforeRuns = false;

        // Mocha has no spec path for an empty suite. Cypress supplies it after the reporter finishes.
        const junitOptions = config.reporterOptions.mochaJunitReporterReporterOptions;
        const junitDirectory = path.resolve(config.projectRoot, path.dirname(junitOptions.mochaFile));
        const workerXml = path.join(junitDirectory, `.worker-${worker}.xml`);
        junitOptions.mochaFile = workerXml;
        junitOptions.includePending = true;
        on('after:spec', (spec) => {
          const specHash = createHash('sha256').update(spec.relative.split(path.sep).join('/')).digest('hex');
          renameSync(workerXml, path.join(junitDirectory, `component-test-output-${specHash}.xml`));
        });

        on('after:run', (results) => {
          const runs = 'runs' in results ? results.runs : [];
          const failed =
            !('runs' in results) ||
            results.totalFailed > 0 ||
            runs.some((run) => Boolean(run.error) || run.stats?.failures !== 0);
          const specs = runs.map((run) => ({
            path: run.spec.relative.split(path.sep).join('/'),
            tests: run.stats?.tests ?? null,
          }));
          const manifest = path.join(runDirectory, `worker-${worker}.json`);
          const temporary = `${manifest}.${process.pid}.tmp`;
          writeFileSync(temporary, JSON.stringify({ worker, failed, specs }), { flag: 'wx' });
          // Publish complete JSON exclusively. An interrupted or duplicate worker leaves evidence for the parent.
          linkSync(temporary, manifest);
          // The scheduler reads these timing records to weight the next run. Mocha omits empty specs.
          runs.forEach((run, index) => {
            if (!run.stats) return;
            const file = specs[index].path;
            const { startedAt, endedAt } = run.stats;
            const duration = run.stats.duration ?? Date.parse(endedAt) - Date.parse(startedAt);
            if (!Number.isFinite(duration) || duration < 0) throw new Error(`Invalid Cypress duration for ${file}`);
            const timing = path.join(config.projectRoot, 'runner-results', `worker-${worker}-${index}.json`);
            writeFileSync(timing, JSON.stringify({ ...run.stats, file, duration }), { flag: 'wx' });
          });
          unlinkSync(temporary);
        });
        return config;
      }

      // eslint-disable-next-line @typescript-eslint/no-var-requires
      require('cypress-mochawesome-reporter/plugin')(on);

      on('before:run', () => {
        cleanZephyrReports({
          rootDir: 'functional-output',
        });
      });

      on('after:run', () => {
        mergeZephyrReports({
          rootDir: 'functional-output',
          dedupe: true,
        });
      });

      return config;
    },
  },
});
