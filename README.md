# GobiernoCR

What the Costa Rican State spends and does, from official data, updated twice a week.

```
├── services/
│   ├── govend/         # Python: FastAPI API, Temporal worker, Supabase migrations
│   └── govweb/         # Next.js website (static)
├── libs/
│   └── sources/        # Reads each public source. No database, no Temporal
├── packages/
│   └── api-client/     # Typed API client, generated from services/govend
├── .github/workflows/  # govend and govweb: checks. publish: update + deploy
├── Justfile            # All commands
└── AGENTS.md           # Rules for people and AI assistants
```

## How it works

[Interactive explanation, in Spanish](https://cr-gov.conocimiento.workers.dev/arquitectura) (source: `services/govweb/public/arquitectura.html`).

```
public sources → Temporal worker → Supabase (Postgres) → FastAPI → Next.js build → Cloudflare
```

GitHub Actions runs the whole chain on Mondays and Thursdays. Temporal and the API start inside that job and stop with it, and the site is static files. Each source is independent: if one fails after three attempts, its last good data stays, the error shows at `/datos`, and GitHub sends an email.

## Run it locally

Needs Docker, [just](https://just.systems), [uv](https://docs.astral.sh/uv/), pnpm and Node 24.

```bash
just install
just db       # local Supabase database
just update   # fills it from the real sources, about 1 minute
just govend   # API on :8000
just govweb   # website on :3000, in another terminal
```

`just check` runs what CI checks. `just` lists everything.
