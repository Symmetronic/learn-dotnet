FROM --platform=$BUILDPLATFORM node:26.15.1-trixie-slim AS build

ENV DO_NOT_TRACK="1"
ENV NPM_REGISTRY="https://registry.npmjs.org/"

WORKDIR /source

COPY .npmrc package.json package-lock.json ./
COPY frontend/package.json frontend/
COPY tests/package.json tests/

RUN npm ci --workspace=frontend

COPY . .

RUN npm run build --workspace=frontend

FROM caddy:2.11.9-alpine

COPY frontend/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /source/frontend/dist /srv
