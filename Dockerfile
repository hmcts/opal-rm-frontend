FROM hmctsprod.azurecr.io/base/node:24-alpine AS dependencies

WORKDIR /opt/app
USER hmcts

# The browser test binary is not needed to compile the application.
ENV CYPRESS_INSTALL_BINARY=0

COPY --chown=hmcts:hmcts .nvmrc package.json yarn.lock .yarnrc.yml ./
COPY --chown=hmcts:hmcts .yarn/ ./.yarn/
# Keep patches/ in the build context even when there are no patch-package files.
COPY --chown=hmcts:hmcts patches/ ./patches/

RUN test "$(node --version)" = "v$(cat .nvmrc)" \
    && corepack yarn install --immutable

FROM dependencies AS build

COPY --chown=hmcts:hmcts angular.json tsconfig.json tsconfig.app.json tsconfig.server.json server.ts server-setup.ts ./
COPY --chown=hmcts:hmcts src/ ./src/
RUN corepack yarn build:ssr

FROM dependencies AS production-dependencies

# The full install has already applied patches. Omit the workspace hook while
# pruning, because its patch-package executable is a development dependency.
RUN node -e "const fs = require('node:fs'); const manifest = JSON.parse(fs.readFileSync('package.json', 'utf8')); delete manifest.scripts.postinstall; fs.writeFileSync('package.json', JSON.stringify(manifest));" \
    && corepack yarn workspaces focus --all --production

FROM hmctsprod.azurecr.io/base/node:24-alpine AS runtime

WORKDIR /opt/app
ENV NODE_ENV=production \
    PORT=5000

COPY --from=production-dependencies --chown=hmcts:hmcts /opt/app/node_modules ./node_modules
COPY --from=build --chown=hmcts:hmcts /opt/app/dist/opal-rm-frontend/browser ./dist/opal-rm-frontend/browser
COPY --from=build --chown=hmcts:hmcts /opt/app/dist/opal-rm-frontend/server ./dist/opal-rm-frontend/server
COPY --chown=hmcts:hmcts config/default.json config/production.json config/custom-environment-variables.json ./config/
# Jenkins supplies the optional version file used in health metadata.
COPY --chown=hmcts:hmcts package.json version* ./

USER hmcts
EXPOSE 5000
CMD ["node", "dist/opal-rm-frontend/server/main.js"]
