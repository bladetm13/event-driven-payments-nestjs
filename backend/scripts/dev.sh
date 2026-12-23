#!/bin/sh
# Dev server: restarts on a change in src/ or in an env file, as Symfony rereads .env on the next
# request. tsx watch ignores dotfiles, so Node's own watch runs, with tsx as the loader.
# Node watches only paths that exist: after creating a new env file, run make be-restart once.
set -eu
set -- --watch-path=src
for file in .env .env.*; do
  if [ -f "$file" ]; then set -- "$@" "--watch-path=$file"; fi
done
exec node "$@" --import tsx src/server.ts
