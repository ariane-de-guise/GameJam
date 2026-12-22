FROM node:22.24.0-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400 AS base
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/serveur/package.json ./apps/serveur/
COPY apps/web/package.json ./apps/web/

FROM base AS build
RUN npm ci --no-audit --no-fund
COPY tsconfig.base.json ./
COPY apps ./apps
RUN npm run build

FROM base AS dependances
RUN npm ci --omit=dev --workspace @adegiz-games/serveur --no-audit --no-fund

FROM node:22.24.0-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400
ENV NODE_ENV=production \
    PORT=8080
WORKDIR /app
RUN adduser -D -u 10001 adegiz \
    && rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /opt/yarn-*
COPY --from=dependances /app/node_modules ./node_modules
COPY --from=dependances /app/apps/serveur/package.json ./apps/serveur/package.json
COPY --from=build /app/apps/serveur/dist ./apps/serveur/dist
COPY apps/serveur/migrations ./apps/serveur/migrations
COPY apps/serveur/donnees ./apps/serveur/donnees
COPY --from=build /app/apps/web/dist ./apps/web/dist
USER adegiz
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:8080/up || exit 1
CMD ["node", "apps/serveur/dist/main.js"]
