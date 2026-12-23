# Edge of the dev stack: one domain for every service, HTTP and HTTPS on each vhost.
# openssl makes the self-signed certificate on the first start (05-cert.sh).
# The nginx config is mounted by docker-compose.yaml: make restart applies a change, no build.
FROM nginx:1.30.8-alpine

RUN apk add --no-cache openssl
# The entrypoint runs only executable scripts; the mode is set here, so the repo keeps none.
COPY --chmod=755 05-cert.sh /docker-entrypoint.d/05-cert.sh
