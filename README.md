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

## Set up production, for free

1. Create a project on Supabase's Free plan. Copy the **Session pooler** connection string from Connect.
2. Create a Cloudflare API token with the "Edit Cloudflare Workers" template.
3. In GitHub, add the secrets `DATABASE_URL`, `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
4. If Cloudflare is connected to this repository, disconnect it: the `publish` workflow deploys now.
5. Run the `publish` workflow by hand once.

| Service | Free limit | We use |
|---|---|---|
| Supabase | 500 MB database, pauses after 7 days idle | about 40 MB, used twice a week |
| GitHub Actions | unlimited in public repositories | minutes per week |
| Cloudflare | static files are free | static files only |
| Temporal | open source | starts inside the job. Temporal Cloud is paid and not used |

## Known limits

- SICOP records what was awarded, not what was paid. On-demand purchases may only record unit prices.
- SICOP publishes a month's file late. The update waits for the newest month, and fails if an older one is missing.
- SICOP has no awards for January since 2024, and is missing whole months before 2023.
- The Asamblea does not publish attendance or votes in a readable format. We do not estimate them.
- Some veto files do not say their date. The site then shows when the file was uploaded, and says so.
- Each December, add the new budget law to `LAWS` in `libs/sources/src/sources/presupuesto.py`.
- The Asamblea's server omits a certificate, so we ship `globalsign-intermedio.crt`. If they change issuer, that source will fail until it is replaced.
