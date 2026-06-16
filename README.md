# DAOOS FinScan

`DAOOS FinScan` is a DAOOS project-first MVP for parsing Ozon Bank PDF statements, categorizing transactions, and reviewing expenses in a mobile-first interface with Telegram bot entry.

## What Is Implemented

- `FastAPI` backend with PostgreSQL persistence
- Ozon Bank PDF parser for text PDFs
- merchant normalization and rule-based categorization
- transaction recategorization with merchant rule saving
- Telegram bot `@DaoosFinScanBot`
- mobile-first frontend rebuilt on the uploaded `daoos-finscan-android.zip` visual language
- desktop web layout using the same design system as the mobile screen

## Project Layout

```text
/opt/daoos/projects/daoos_finscan
  .daoos/project.json
  state/project.json
  backend/
  frontend/
  bot/
  uploads/
  logs/
  runtime/
  docker-compose.yml
  codemagic.yaml
  .env.example
```

## Runtime URLs

- public project URL: `https://daoos.ai/daoos_finscan/`
- demo report URL:
  `https://daoos.ai/daoos_finscan/?upload_id=b04d55f6-f671-4453-899e-9b6fff99e8a2`
- bot URL: `https://t.me/DaoosFinScanBot`

## Core Flow

```text
Telegram user
  -> bot receives PDF
  -> backend stores file
  -> parser extracts statement + transactions
  -> merchant normalizer derives aliases
  -> category engine assigns category
  -> frontend opens report by upload_id
  -> user fixes category manually
  -> backend stores category + optional merchant rule
```

## API Surface

- `GET /health`
- `POST /api/v1/uploads`
- `GET /api/v1/reports/{upload_id}`
- `GET /api/v1/uploads/{upload_id}/transactions`
- `PATCH /api/v1/transactions/{transaction_id}/category`
- `GET /api/v1/categories`
- `GET /api/v1/my-reports`

## Test Statement

Source file:

- `/opt/downloads/ozonbank_document_29040969.pdf`

Observed from parser:

- period: `2026-05-01` to `2026-05-19`
- opening balance: `7 434.15`
- income total: `345 648.85`
- expense total: `264 664.29`
- closing balance: `88 418.71`
- parsed transactions: `212`

Current auto-categorization on expense transactions:

- recognized: `157 / 174`
- recognition rate: `90.23%`

## UI Verification

Artifacts saved after the refreshed UI build:

- mobile: [mobile.png](/opt/daoos/services/playwright-runner/artifacts/2026-05-20/daoos_finscan/mobile.png)
- tablet: [tablet.png](/opt/daoos/services/playwright-runner/artifacts/2026-05-20/daoos_finscan/tablet.png)
- desktop: [desktop.png](/opt/daoos/services/playwright-runner/artifacts/2026-05-20/daoos_finscan/desktop.png)

Verification notes:

- local frontend build passes
- local backend serves updated static assets
- external slug serves updated asset bundle
- local Chromium DOM render confirms populated `#root`
- external headless browser check is limited by proxy `407` in this environment, so external verification was completed by HTML and asset checks rather than full browser automation

## Run Locally

```bash
cd /opt/daoos/projects/daoos_finscan
docker compose up --build
```

Backend:

- `http://127.0.0.1:9320`

Frontend dev server:

- `http://127.0.0.1:9321`

## Branching And Git Strategy

This project currently lives as a DAOOS runtime project directory and is **not** its own local git repository. That is intentional in this environment.

Recommended Git strategy:

1. Create a dedicated GitHub repo, for example `daoosai/daoos_finscan`.
2. Keep `/opt/daoos/projects/daoos_finscan` as runtime source.
3. Maintain a **separate mirror checkout outside `/opt/daoos`**, for example under `/opt/backups/git/daoos_finscan/repo`.
4. Sync project files from the DAOOS project directory into that mirror checkout before commit/push.

Recommended branches:

- `legacy-mvp` for the first simple UI snapshot
- `main` for the current refreshed UI
- feature branches like `feature/codemagic`, `feature/android-shell`, `feature/parser-v2`

## Codemagic

A starter `codemagic.yaml` is included for the web build pipeline.

Current scope:

- install frontend dependencies
- run production build
- publish `frontend/dist` as build artifact

What is **not** ready yet:

- Android native build in Codemagic
- Play Store / APK / AAB packaging

For Android pipeline you have two pragmatic options:

1. Add a Capacitor Android shell around the current web app.
2. Promote the uploaded Kotlin prototype into a real Gradle Android app and point it at the same backend.

For MVP speed, I recommend option 1 first.

## Known Limitations

- Alembic migrations are not finished; bootstrap still relies on `create_all` and seeds
- parser targets text PDFs only
- Telegram bot runtime is configured, but full real-user E2E should still be tested from Telegram chat after each meaningful change
- no Android application module exists yet, only web UI plus uploaded Kotlin reference code
- the public URL is verified by asset and HTML checks; full external headless browser automation is constrained by proxy auth in this environment

## Notes

- no OCR in MVP
- no bank API integrations in MVP
- no ML classifier in MVP
- if PDF statement reading becomes reusable across DAOOS projects, move it into a shared DAOOS MCP integration after this MVP stabilizes
