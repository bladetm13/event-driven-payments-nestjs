# Compose reads only .env by itself. The personal .env.local comes after it, so its values win.
# make reads the same files, for the ports that make itself publishes (fe-trace).
-include .env
-include .env.local
DOCKER_COMPOSE = docker compose --env-file .env $(if $(wildcard .env.local),--env-file .env.local)
# Plain text, no ANSI colors: when Claude Code runs make, or when the caller sets NO_COLOR.
EXEC_ENV = $(if $(or $(CLAUDECODE),$(NO_COLOR)),-e NO_COLOR=1 -e FORCE_COLOR=0)
# backend/, frontend/ and the repo root are independent Yarn projects.
# Each command runs in its own project's container, where that project is mounted at /app.
EXEC_BACKEND = $(DOCKER_COMPOSE) exec -T $(EXEC_ENV) -w /app backend
EXEC_FRONTEND = $(DOCKER_COMPOSE) exec -T $(EXEC_ENV) -w /app frontend
RUN_BACKEND = $(DOCKER_COMPOSE) run --rm --no-deps backend
RUN_FRONTEND = $(DOCKER_COMPOSE) run --rm --no-deps frontend
TOOLS = $(DOCKER_COMPOSE) run --rm --no-deps $(EXEC_ENV) tools corepack yarn

# The local images remap the node user to this uid, so files on the bind mount stay yours.
export DOCKER_UID := $(shell id -u)

# The app URL behind the edge (links in emails): the scheme from EDGE_HTTPS, the port only when it
# is not the default one. Compose cannot branch, so make builds it from the root .env.
ifeq ($(EDGE_HTTPS),true)
  EDGE_URL := https://$(EDGE_DOMAIN)$(if $(filter-out 443,$(EDGE_HTTPS_PORT)),:$(EDGE_HTTPS_PORT))
else
  EDGE_URL := http://$(EDGE_DOMAIN)$(if $(filter-out 80,$(EDGE_HTTP_PORT)),:$(EDGE_HTTP_PORT))
endif
export EDGE_URL

.DEFAULT_GOAL := help

##@ Stack

.PHONY: up
up: backend/node_modules frontend/node_modules frontend/public/env.json var/certs ## Start the stack and wait until it is healthy
	$(DOCKER_COMPOSE) up --remove-orphans --detach --wait

# The edge writes its certificate here. Made by make, so the folder is yours, not root's.
var/certs:
	mkdir -p $@

.PHONY: down
down:
	$(DOCKER_COMPOSE) down --remove-orphans
	scripts/hooks/run.sh --stop

# Each project installs only when its own manifest, lockfile or Yarn settings change.
# A new Node version (a Dockerfile change) needs make rebuild: it reinstalls every project.
backend/node_modules: backend/package.json backend/yarn.lock backend/.yarnrc.yml
	$(RUN_BACKEND) yarn install --immutable
	@touch $@

frontend/node_modules: frontend/package.json frontend/yarn.lock frontend/.yarnrc.yml
	$(RUN_FRONTEND) yarn install --immutable
	@touch $@

node_modules: package.json yarn.lock .yarnrc.yml
	$(TOOLS) install --immutable
	@touch $@

##@ Both sides (backend, then frontend)

.PHONY: install
install: var/certs frontend/public/env.json ## Fully clean project: images, dependencies of all three projects, stack, dev database reset to the fixtures, API client
	$(DOCKER_COMPOSE) --profile tools build
	$(MAKE) -B node_modules
	$(MAKE) be-install fe-install
	$(MAKE) down up
	$(MAKE) be-db-reset fe-orval

.PHONY: lint
lint: be-lint fe-lint ## ESLint --fix, then typecheck

.PHONY: typecheck
typecheck: be-typecheck fe-typecheck ## Typecheck

.PHONY: check
check: be-check fe-check

.PHONY: image
image: be-image fe-image ## Build both production images

.PHONY: restart
restart: ## Recreate every container (picks up docker-compose.yaml and .env changes) and wait until healthy
	$(DOCKER_COMPOSE) up --remove-orphans --detach --wait --force-recreate

# After git pull or a branch switch: every step that a change of the repo can make stale.
.PHONY: rebuild
rebuild: var/certs frontend/public/env.json ## Bring the project up to date and keep the dev data: images, dependencies, stack, new migrations, fixtures, API client
	$(DOCKER_COMPOSE) build
	$(MAKE) -B node_modules
	$(MAKE) be-install fe-install
	$(MAKE) down up
	$(MAKE) be-db-migrate be-db-load-fixtures fe-orval

##@ Backend (be-)

.PHONY: be-install
be-install: ## Install backend dependencies from the lockfile
	$(RUN_BACKEND) yarn install --immutable
	@touch backend/node_modules

.PHONY: be-lint
be-lint: ## ESLint --fix, then typecheck
	$(EXEC_BACKEND) yarn lint --fix
	$(EXEC_BACKEND) yarn typecheck

.PHONY: be-typecheck
be-typecheck: ## Typecheck
	$(EXEC_BACKEND) yarn typecheck

.PHONY: be-check
be-check: ## Backend gate: module structure, test placement, lint, typecheck, unused code (knip), schema drift, unit + integration tests: make be-check <path>
	$(EXEC_BACKEND) yarn check:structure
	$(EXEC_BACKEND) yarn lint
	$(EXEC_BACKEND) yarn typecheck
	$(EXEC_BACKEND) yarn knip --no-progress
	$(EXEC_BACKEND) yarn db:check-drift

.PHONY: be-db-migrate
be-db-migrate: ## Apply migrations to the dev database
	$(EXEC_BACKEND) yarn db:migrate

.PHONY: be-db-load-fixtures
be-db-load-fixtures: ## Load the fixtures (four demo users) into the dev database; a second run sets them back
	$(EXEC_BACKEND) yarn db:fixtures

.PHONY: be-db-reset
be-db-reset: ## Drop every table of the dev database, migrate, load the fixtures, run the token cleanup
	$(EXEC_BACKEND) yarn db:reset

.PHONY: be-db-generate
be-db-generate: ## Generate a migration from schema changes: make be-db-generate add_users
	@test -n "$(firstword $(PASS))" || (echo "Usage: make be-db-generate <snake_case_name>" && exit 1)
	$(EXEC_BACKEND) yarn db:generate --name=$(firstword $(PASS))

.PHONY: be-image
be-image: ## Production image ai-project-factory-backend:local
	docker build -f docker/backend/prod/Dockerfile --build-context contract=contract \
		-t ai-project-factory-backend:local backend

.PHONY: be-rebuild
be-rebuild: backend/node_modules ## Rebuild the dev image and recreate only the backend container
	$(DOCKER_COMPOSE) build backend
	$(DOCKER_COMPOSE) up --detach --wait --no-deps --force-recreate backend

.PHONY: be-bash
be-bash: ## Shell in the backend container (backend/ is /app)
	$(DOCKER_COMPOSE) exec -w /app backend bash

##@ Frontend (fe-)

.PHONY: fe-install
fe-install: frontend/public/env.json ## Install frontend dependencies from the lockfile
	$(RUN_FRONTEND) yarn install --immutable
	@touch frontend/node_modules

# Runtime config of the web app (gitignored). A fresh checkout starts from the committed sample.
# No prerequisite on the sample: a changed sample must never overwrite your values.
# The dev server checks the file against the sample on every start.
frontend/public/env.json:
	mkdir -p frontend/public
	cp frontend/env.json.sample $@

.PHONY: fe-orval
fe-orval: ## Generate the API client
	$(EXEC_FRONTEND) yarn api

.PHONY: fe-lint
fe-lint: ## ESLint --fix, then typecheck
	$(EXEC_FRONTEND) yarn lint --fix
	$(EXEC_FRONTEND) yarn typecheck

.PHONY: fe-typecheck
fe-typecheck: ## Typecheck
	$(EXEC_FRONTEND) yarn typecheck

.PHONY: fe-check
fe-check: ## Frontend gate: test placement, generated shadcn code, lint, typecheck, unused code (knip), unit tests: make fe-check <path>
	$(EXEC_FRONTEND) yarn shadcn:check
	$(EXEC_FRONTEND) yarn lint
	$(EXEC_FRONTEND) yarn typecheck
	$(EXEC_FRONTEND) yarn knip --no-progress

.PHONY: fe-image
fe-image: ## Production image ai-project-factory-frontend:local
	docker build -f docker/frontend/prod/Dockerfile --build-context nginx-conf=docker/frontend/prod/nginx \
		--build-context contract=contract \
		-t ai-project-factory-frontend:local frontend

.PHONY: fe-rebuild
fe-rebuild: frontend/node_modules ## Rebuild the dev image and recreate only the frontend container
	$(DOCKER_COMPOSE) build frontend
	$(DOCKER_COMPOSE) up --detach --wait --no-deps --force-recreate frontend

.PHONY: fe-bash
fe-bash: ## Shell in the frontend container (frontend/ is /app)
	$(DOCKER_COMPOSE) exec -w /app frontend bash



##@ Tools

.PHONY: help
help: ## Show this help
	@awk 'BEGIN {FS = ":.*##"; printf "Usage: make \033[36m<target>\033[0m [args]\n"} \
		/^[a-zA-Z_-]+:.*?##/ { printf "  \033[36m%-16s\033[0m %s\n", $$1, $$2 } \
		/^##@/ { printf "\n\033[1m%s\033[0m\n", substr($$0, 5) }' $(MAKEFILE_LIST)
