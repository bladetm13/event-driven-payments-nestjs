#!/bin/sh
# Makes a self-signed certificate for EDGE_DOMAIN and *.EDGE_DOMAIN in /etc/nginx/certs
# (var/certs/ on the host, gitignored). The private key never enters git.
# It is made again only when the domain changes, so the trust the browser was given stays.
set -eu
dir=/etc/nginx/certs
if [ -f "$dir/edge.crt" ] && [ "$(cat "$dir/domain" 2>/dev/null)" = "$EDGE_DOMAIN" ]; then
  exit 0
fi
mkdir -p "$dir"
openssl req -x509 -newkey rsa:2048 -nodes -days 825 \
  -keyout "$dir/edge.key" -out "$dir/edge.crt" \
  -subj "/CN=$EDGE_DOMAIN" \
  -addext "subjectAltName=DNS:$EDGE_DOMAIN,DNS:*.$EDGE_DOMAIN" 2>/dev/null
echo "$EDGE_DOMAIN" > "$dir/domain"
# The files belong to the developer, so they can be copied into a trust store without sudo.
chown -R "${EDGE_UID:-1000}:${EDGE_UID:-1000}" "$dir"
echo "05-cert.sh: made a self-signed certificate for $EDGE_DOMAIN and *.$EDGE_DOMAIN"
