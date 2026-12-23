#!/bin/sh
# Runs a hook script of scripts/hooks/ in the tools image, so the host needs no Node.js.
#   scripts/hooks/run.sh <script.mjs> [args]   the hook input comes on stdin, as Claude Code
#                                              and Codex send it
#   scripts/hooks/run.sh --stop                remove the hook container (make down does it)
#
# A long-lived container answers each call through docker exec (about 0.1 s; docker run --rm takes
# about 0.5 s on every tool call). The first call starts the container, so hooks do not need the
# stack: an agent can run `make up` itself.
# The repo is mounted at its host path: Claude Code and Codex pass absolute host paths.
# If Docker cannot run the hook, the script exits 2: a hook that cannot check must block,
# because any other exit code lets the tool call through.
# This runner is for guard hooks, which fail closed; a record hook (ADR-0013) never runs through it.
set -u

root=$(CDPATH='' cd -- "$(dirname -- "$0")/../.." && pwd)
# One container per clone: the path tells two clones apart.
name="factory-hooks-$(printf '%s' "$root" | cksum | cut -d ' ' -f 1)"

block() {
  echo "Blocked: the hook could not run in Docker ($1). Start Docker if it is stopped, then retry; the next call builds the tools image if it is missing." >&2
  exit 2
}

if [ "${1:-}" = "--stop" ]; then
  docker rm -f "$name" >/dev/null 2>&1
  exit 0
fi
[ $# -ge 1 ] || block "no hook script given"

# Compose reads the root env files in the same order as make, so the image name is the same.
compose() {
  if [ -f "$root/.env.local" ]; then
    docker compose --project-directory "$root" --env-file "$root/.env" --env-file "$root/.env.local" "$@"
  else
    docker compose --project-directory "$root" --env-file "$root/.env" "$@"
  fi
}

start() {
  image=$(compose config --images tools 2>/dev/null) || block "docker compose failed"
  [ -n "$image" ] || block "no tools image in docker-compose.yaml"
  if ! docker image inspect "$image" >/dev/null 2>&1; then
    compose build tools >&2 || block "the tools image did not build"
  fi
  # Two hook calls may start it at once: the loser's docker run fails, and its exec below works.
  docker run --detach --rm --init --name "$name" --user "$(id -u):$(id -g)" \
    --volume "$root:$root" --workdir "$root" --env HOME=/tmp \
    "$image" sleep infinity >/dev/null 2>&1 || true
}

running() {
  [ "$(docker container inspect --format '{{.State.Running}}' "$name" 2>/dev/null)" = "true" ]
}

script=$1
shift
if ! running; then
  start
  # A parallel call may have created the container a moment ago: give it time to run.
  tries=0
  until running; do
    tries=$((tries + 1))
    [ "$tries" -le 50 ] || block "the hook container did not start"
    sleep 0.1
  done
fi

docker exec --interactive --env CLAUDE_PROJECT_DIR="$root" "$name" \
  node "$root/scripts/hooks/$script" "$@"
code=$?
# 0 allows, 2 blocks. Any other code is a failure of the hook itself: it blocks too.
[ "$code" -eq 0 ] || [ "$code" -eq 2 ] || block "the hook exited with $code"
exit "$code"
