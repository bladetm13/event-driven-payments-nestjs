# Repo tools image (Prettier, OpenSpec, factory scripts): Node and Corepack, nothing else.
# Node 25+ ships without Corepack, so it comes from npm, pinned. Then npm goes: nothing in the
# image runs it, and its bundled packages carry known CVEs.
FROM node:26.13.1-trixie-slim

ARG COREPACK_VERSION=0.36.0
RUN npm install --global corepack@"$COREPACK_VERSION" \
    && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx
