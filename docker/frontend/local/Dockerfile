# Local frontend image. Code is bind-mounted, so the image holds only the toolchain.
# Change the Node version here only; the other app has its own image.
FROM node:26.13.1-trixie-slim

ARG uid
# Node 25+ ships without Corepack, so it comes from npm, pinned. Then npm goes: nothing in the
# image runs it, and its bundled packages carry known CVEs.
ARG COREPACK_VERSION=0.36.0

USER root
RUN if [ "$uid" != "1000" ]; then usermod -u "$uid" node && groupmod -g "$uid" node; fi \
    && npm install --global corepack@"$COREPACK_VERSION" \
    && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx \
    && corepack enable \
    && mkdir -p /app /home/node/.yarn /home/node/.cache \
    && chown -R node:node /app /home/node

ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
WORKDIR /app
USER node
