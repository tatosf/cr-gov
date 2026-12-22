set dotenv-load

supabase := "pnpm dlx supabase@2 --workdir services/govend"

# List commands
default:
    @just --list

# Install everything
install:
    uv sync
    pnpm install

# Start the local database and apply migrations (needs Docker)
db:
    {{supabase}} db start
    {{supabase}} migration up --local

# Stop the local database
db-stop:
    {{supabase}} stop

# Apply pending migrations to the database in DATABASE_URL
migrate:
    {{supabase}} db push --db-url "$DATABASE_URL"

# Update the data: all sources, or only the ones named
update *sources:
    uv run python -m govend.worker once {{sources}}

# Permanent worker (needs TEMPORAL_ADDRESS)
worker:
    uv run python -m govend.worker

# API on port 8000
govend:
    uv run uvicorn govend.api:app --port 8000 --reload --reload-dir services/govend --reload-dir libs

# Website on port 3000 (needs `just govend` running)
govweb:
    pnpm --filter @cr-gov/govweb dev

# Generate the TypeScript types from the API
types:
    uv run python -c "import json; from govend.api import app; print(json.dumps(app.openapi(), indent=1))" > packages/api-client/openapi.json
    pnpm --filter @cr-gov/api-client generate

# Build the website into services/govweb/out, with a temporary API
build:
    #!/usr/bin/env bash
    set -euo pipefail
    uv run uvicorn govend.api:app --port 8765 --log-level warning &
    trap "kill $!" EXIT
    curl -fsS --retry 20 --retry-delay 1 --retry-connrefused --max-time 5 http://127.0.0.1:8765/health > /dev/null
    API_URL=http://127.0.0.1:8765 pnpm --filter @cr-gov/govweb build

# Publish services/govweb/out to Cloudflare
deploy:
    pnpm --filter @cr-gov/govweb run deploy

lint:
    uv run ruff check .
    uv run ruff format --check .
    pnpm --filter @cr-gov/govweb lint

# Fix what can be fixed automatically
format:
    uv run ruff check --fix .
    uv run ruff format .

typecheck:
    pnpm -r typecheck

test:
    uv run pytest -q

# Everything CI checks, except the build
check: lint typecheck test
