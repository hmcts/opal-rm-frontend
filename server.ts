import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
const domino = require('domino-ext');
const distFolder = join(process.cwd(), 'dist/opal-rm-frontend/browser');
const template = readFileSync(join(distFolder, 'index.html'), 'utf8');

const win = domino.createWindow(template.toString());

// Add requires shims here...
global['window'] = win;
global['document'] = win.document;
global['self'] = win;

import 'zone.js/node';
import { APP_BASE_HREF } from '@angular/common';
import { CommonEngine } from '@angular/ssr/node';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import { Logger } from '@hmcts/nodejs-logging';
import config from 'config';
import bootstrap from './src/main.server';
import { createSsrSocketRequest } from './src/app/server/ssr-socket-request';
import { renderSsrResponse } from './src/app/server/ssr-response';
import { getSsrSessionCookie, SSR_SESSION_CONTEXT } from './src/app/server/ssr-session.interceptor';

import {
  getRoutesConfig,
  configureApiProxyRoutes,
  configureSession,
  configureCsrf,
  configureSecurityHeaders,
  configureMonitoring,
} from './server-setup';

import { SessionConfiguration, SsoConfiguration } from '@hmcts/opal-frontend-common-node/interfaces';
import { addDynatraceScript } from '@hmcts/opal-frontend-common-node/dynatrace';
import { HealthCheck } from '@hmcts/opal-frontend-common-node/health';
import { PropertiesVolume } from '@hmcts/opal-frontend-common-node/properties-volume';
import { Routes } from '@hmcts/opal-frontend-common-node/routes';

const indexHtml = existsSync(join(distFolder, 'index.original.html'))
  ? join(distFolder, 'index.original.html')
  : join(distFolder, 'index.html');

const sessionConfiguration: SessionConfiguration = {
  sessionExpiryUrl: '/session/expiry',
};

const ssoConfiguration: SsoConfiguration = {
  login: '/sso/login',
  loginCallback: '/sso/login-callback',
  logout: '/sso/logout',
  logoutCallback: '/sso/logout-callback',
  authenticated: '/sso/authenticated',
};

const serverLogger = Logger.getLogger('server');
const ssrLogger = Logger.getLogger('SSR');

let serverAddress: ReturnType<import('node:http').Server['address']>;

function app(): Express {
  const server = express();

  const indexDocument = readFileSync(indexHtml, 'utf8');
  const dynatraceDocument = addDynatraceScript(indexDocument, {
    enabled: String(config.get('dynatrace.enabled')).toLowerCase() === 'true',
    scriptUrl: config.get<string>('dynatrace.scriptUrl'),
  });
  // Passing a file path lets Angular use prerendered HTML before rendering the supplied document.
  const renderDocument =
    dynatraceDocument === indexDocument ? { documentFilePath: indexHtml } : { document: dynatraceDocument };

  const commonEngine = new CommonEngine({
    allowedHosts: [
      'localhost',
      'opal-rm-frontend.staging.platform.hmcts.net',
      'opal-rm-frontend-staging.staging.platform.hmcts.net',
      'opal-rm-frontend.demo.platform.hmcts.net',
      'opal-rm-frontend.ithc.platform.hmcts.net',
      'opal-rm-frontend.test.platform.hmcts.net',
      '*.dev.platform.hmcts.net',
      'opal-rm-frontend.staging.apps.hmcts.net',
      'opal-rm-frontend-staging.staging.apps.hmcts.net',
      'opal-rm-frontend.demo.apps.hmcts.net',
      'opal-rm-frontend-r1c.demo.apps.hmcts.net',
      'opal-rm-frontend.ithc.apps.hmcts.net',
      'opal-rm-frontend.test.apps.hmcts.net',
      '*.dev.apps.hmcts.net',
    ],
  });

  server.set('view engine', 'html');
  server.set('views', distFolder);

  new PropertiesVolume().enableFor(server, config);
  configureSession(server);
  configureCsrf(server);
  configureSecurityHeaders(server);
  new HealthCheck().enableFor(server, 'opal-rm-frontend');

  const {
    sessionExpiryConfiguration,
    routesConfiguration,
    opalUserServiceConfiguration,
    userStateConfiguration,
    proxyConfiguration,
  } = getRoutesConfig();

  configureApiProxyRoutes(server, proxyConfiguration);

  server.get('/health', (_req: Request, res: Response) => {
    res.status(200).send('OK');
  });

  new Routes().enableFor({
    app: server,
    ssoEnabled: config.get('features.sso.enabled'),
    expiryConfiguration: sessionExpiryConfiguration,
    routesConfiguration,
    sessionConfiguration,
    ssoConfiguration,
    opalUserServiceConfig: opalUserServiceConfiguration,
    userStateConfiguration,
    proxyConfiguration,
  });

  const serverTransferState = configureMonitoring();

  // Serve static files from /browser. Using middleware instead of wildcard route
  // avoids path-to-regexp wildcard errors introduced in Express 5.
  server.use(
    express.static(distFolder, {
      maxAge: '1y',
      index: false,
    }),
  );

  // All regular routes use the Angular engine
  server.get(/.*/, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { protocol, originalUrl, baseUrl, headers } = req;

      await renderSsrResponse(
        commonEngine,
        {
          bootstrap,
          ...renderDocument,
          url: `${protocol}://${headers.host}${originalUrl}`,
          publicPath: distFolder,
          providers: [
            { provide: APP_BASE_HREF, useValue: baseUrl },
            {
              provide: SSR_SESSION_CONTEXT,
              useValue: {
                port: req.socket.localPort,
                send: typeof serverAddress === 'string' ? createSsrSocketRequest(serverAddress) : undefined,
                cookie: getSsrSessionCookie(headers.cookie, routesConfiguration.prefix),
              },
            },
            {
              provide: 'serverTransferState',
              useValue: serverTransferState,
            },
          ],
        },
        res,
        ssoConfiguration,
      );
    } catch (err) {
      ssrLogger.error('SSR render failed', err);
      next(err);
    }
  });

  server.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    serverLogger.error(`Unhandled error processing ${req.method} ${req.originalUrl}`, err);

    if (res.headersSent) {
      return next(err);
    }

    res.status(500).send('Internal Server Error');
  });

  return server;
}

function run(): void {
  const port = process.env['PORT'] || 5000;

  // Start up the Node server
  const server = app();

  const listener = server.listen(port, () => {
    serverAddress = listener.address();
    serverLogger.info(`Server listening on http://localhost:${port}`);
  });
}

// Webpack will replace 'require' with '__webpack_require__'
// '__non_webpack_require__' is a proxy to Node 'require'
// The below code is to ensure that the server is run only when not requiring the bundle.
declare const __non_webpack_require__: NodeRequire;
const mainModule = __non_webpack_require__.main;
const moduleFilename = (mainModule && mainModule.filename) || '';
if (moduleFilename === __filename || moduleFilename.includes('iisnode')) {
  run();
}
