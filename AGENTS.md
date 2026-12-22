# Guidelines

**No number without a source.** Never add sample, estimated or hand-written figures. If something is not public, say so at `/datos`. This site names real people.

**Data, not opinion.** Titles name the dataset. No headlines, rankings presented as findings, highlighted values, causes or judgements. The reader draws the conclusions.

## Where things go

- `libs/sources`: fetch and clean one source, return dataclasses. Must not import `govend`.
- `services/govend`: `activities.py` connects sources to `store.py` (writes). `api.py` reads. `workflows.py` must stay deterministic.
- `services/govweb`: reads only through `@cr-gov/api-client`, at build time. No database access.

## Rules

- Comments, docs and Python in English. Domain names (`institucion`, `monto`), names in `services/govweb` and everything a visitor reads in Spanish.
- Use `require` to reject incomplete answers from a source. Failing is better than publishing half the data.
- When a source leaves a value out, store null and say so on the page. Do not fill it with a guess.
- Each `save_*` replaces its data in one transaction.
- Tables live in the `crgov` schema, which Supabase does not expose. Do not move them to `public`.
- Never return supplier ids from the API: some belong to people.
- Do not get around a site's bot blocking.
- `services/govweb/public/arquitectura.html` explains the architecture to visitors. Update it when the pipeline changes.
- Everything must keep running on free plans.
- Never edit an applied migration. Add a new one.
- Pin GitHub Actions to a full commit SHA. Give a secret only to the step that uses it.
- A bug fix comes with a test that fails without it.
- After changing `models.py` or a route, run `just types`.

## Add a source

1. Write `libs/sources/src/sources/<name>.py`, with a test if it parses anything unusual.
2. Add a migration, a `save_*` in `store.py`, and an entry in `UPDATES` in `activities.py`.
3. Add its model and route, then run `just types`.
4. List it in `services/govweb/src/app/datos/page.tsx`.

Before finishing: `just check && just build`.
