# Brasileirão Action Zones

**See which Brasileirão Série A player leads each zone of the pitch, for passes, shots, tackles and touches.**

[![CI](https://github.com/gxrciafelipe/football-stats/actions/workflows/ci.yml/badge.svg)](https://github.com/gxrciafelipe/football-stats/actions/workflows/ci.yml)
[![Deploy check](https://github.com/gxrciafelipe/football-stats/actions/workflows/deploy-check.yml/badge.svg)](https://github.com/gxrciafelipe/football-stats/actions/workflows/deploy-check.yml)

- **Live app:** https://football-stats-ghmj.onrender.com
- **Jira project:** [Football Stats Brasileirao (FSB)](https://my-team-zi6lrqaa.atlassian.net/jira/software/projects/FSB/boards/34)
- **Release:** v1.0.0 (final project, Sprint 3)

![Pitch showing the leading passer in every zone, with the heatmap and a zone's top 5](docs/screenshots/pitch-passes.png)

## Contents

- [The problem](#the-problem)
- [Features](#features)
- [Getting started](#getting-started)
- [Usage](#usage)
- [Architecture](#architecture)
- [Design patterns](#design-patterns)
- [API](#api)
- [Testing](#testing)
- [CI/CD and deployment](#cicd-and-deployment)
- [Monitoring and error handling](#monitoring-and-error-handling)
- [Troubleshooting](#troubleshooting)
- [Known limitations and future work](#known-limitations-and-future-work)
- [Project management](#project-management)

## The problem

Fans and Cartola FC (fantasy league) managers can easily find a player's _totals_, but not _where_ on the pitch those actions happen. Questions like "who controls the left half-space?" or "which midfielder wins the ball highest up the pitch?" usually need paid scouting tools, or opening heatmaps one player at a time. Action Zones splits the pitch into a grid and names the player who leads each zone, across the whole league, on one screen. Filters by club, position and round then answer the narrower questions.

> **Demo data:** the 20 clubs are the real 2026 Série A teams, but the **players and all numbers are simulated** by a seeded generator (see [Data](#data)). The app says so on every page. Free, licensed Brasileirão event data with pitch coordinates is not available, and scraping sites such as Sofascore breaks their terms. The data layer is built so a licensed source can replace the generator without changing the rest of the app.

## Features

| Feature                                                                                                    | Story                   |
| ---------------------------------------------------------------------------------------------------------- | ----------------------- |
| Pitch with to-scale markings, split into zones; each shows the leader's club badge, name and count         | FSB-8                   |
| Four metrics: **completed passes**, **shots**, **tackles won**, **touches**                                | FSB-9, FSB-14           |
| Filters by **team**, **position** and **round range**, combinable, with a reset                            | FSB-15, FSB-16, FSB-17  |
| Grid sizes **6 × 3**, **6 × 4** and **12 × 8** (compact zones on the fine grid; 12 × 8 disabled on phones) | FSB-18                  |
| **Heatmap** shading by zone activity, with a legend and an on/off toggle                                   | FSB-19                  |
| Click (or Tab + Enter) a zone for its **top 5 players**, with counts and shares; Esc closes                | FSB-12                  |
| **First-visit guide** (3 steps), skippable and reopenable from "How it works"                              | FSB-23                  |
| Loading, updating, error and retry states; an error boundary instead of a blank page                       | FSB-8, FSB-20           |
| REST API with validation and one JSON error format                                                         | FSB-7, FSB-15 to FSB-17 |
| Structured logs, request ids, detailed health check, browser error reporting                               | FSB-20                  |
| 171 unit/integration tests and 20 end-to-end runs in CI; deploy verified after every release               | FSB-10, FSB-21          |

<table>
  <tr>
    <td width="62%"><img src="docs/screenshots/filters-fine-grid.png" alt="Touches by Palmeiras midfielders in rounds 2 to 4 on the 12 by 8 grid" /></td>
    <td><img src="docs/screenshots/mobile.png" alt="The app on a phone" /></td>
  </tr>
  <tr>
    <td align="center">Palmeiras midfielders, touches, rounds 2–4, 12 × 8 grid</td>
    <td align="center">Phone layout</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/pitch-shots.png" alt="Shots with a zone's top 5 players" /></td>
    <td><img src="docs/screenshots/onboarding.png" alt="First-visit guide highlighting the pitch" /></td>
  </tr>
  <tr>
    <td align="center">Shots, with a zone's top 5</td>
    <td align="center">First-visit guide</td>
  </tr>
</table>

### Tech stack

| Layer      | Choice                                                 | Why                                                                                    |
| ---------- | ------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| Frontend   | React 19 + Vite 7                                      | Component model fits a grid of repeated zones; fast dev server and build               |
| Backend    | Node.js 22 + Express 5                                 | Same language on both sides; Express 5 forwards errors thrown in handlers              |
| Validation | Zod 4                                                  | One schema style for query strings, error reports and seed files                       |
| Security   | Helmet, express-rate-limit, body size limit            | Security headers, 100 requests/minute per IP, 10 KB JSON bodies                        |
| Testing    | Vitest 5, Supertest, React Testing Library, Playwright | Unit, integration and real-browser end-to-end tests                                    |
| Quality    | ESLint 9, Prettier, EditorConfig, npm audit            | Same style everywhere and no known-vulnerable dependencies, enforced in CI             |
| CI/CD      | GitHub Actions + Render Blueprint (`render.yaml`)      | Tests on every PR; only tested code reaches `main`, which deploys and is verified live |

## Getting started

**Requirements:** Node.js 20.19 or newer (22 recommended, see `.nvmrc`) and npm 10.

```bash
git clone https://github.com/gxrciafelipe/football-stats.git
cd football-stats
npm ci          # installs exactly what package-lock.json lists
npm run dev
```

`npm run dev` starts both apps with live reload:

- **Client:** http://localhost:5173 (Vite proxies `/api` to the server)
- **API:** http://localhost:3001/api/health

To run the production build locally (one server for API and client):

```bash
npm run build
npm start          # http://localhost:3001
```

### Scripts

| Command                           | What it does                                                                      |
| --------------------------------- | --------------------------------------------------------------------------------- |
| `npm run dev`                     | Start client and server together, with live reload                                |
| `npm test`                        | Unit and integration tests for server and client                                  |
| `npm run test:coverage`           | The same, with coverage reports (`server/coverage`, `client/coverage`)            |
| `npm run test:e2e`                | Build, start the production server and run the Playwright tests (desktop + phone) |
| `npm run lint`                    | Lint all code with ESLint                                                         |
| `npm run format` / `format:check` | Format with Prettier / check formatting                                           |
| `npm run build`                   | Build the client into `client/dist`                                               |
| `npm start`                       | Start the server (serves `client/dist` if it exists)                              |
| `npm run seed -w server`          | Regenerate the seed dataset (always identical output)                             |
| `npm run smoke -- <url>`          | Check a running instance, e.g. the live app                                       |

The first time you run `npm run test:e2e`, install the browser with `npx playwright install chromium`.

### Environment variables

All are optional; the defaults work for local development.

| Variable            | Default                    | Purpose                                                                          |
| ------------------- | -------------------------- | -------------------------------------------------------------------------------- |
| `PORT`              | `3001`                     | Port the server listens on                                                       |
| `NODE_ENV`          | `development`              | `production` on Render                                                           |
| `LOG_LEVEL`         | `info` (`silent` in tests) | `debug`, `info`, `warn`, `error` or `silent`                                     |
| `DATA_PROVIDER`     | `seed`                     | Which data source to use (see [Strategy](#2-strategy-where-the-data-comes-from)) |
| `RENDER_GIT_COMMIT` | `local`                    | Set by Render; reported by `/api/health`                                         |

## Usage

1. Open the app. On a first visit a short guide explains the page; skip it or click through.
2. Pick an **action** (completed passes, shots, tackles won, touches). Each zone shows the player with the most of it there. Warmer zones are busier (turn the heatmap off with its checkbox).
3. Narrow it down with **Team**, **Position** and **From/To round**. The title shows what is filtered, e.g. "Palmeiras · Midfielders · Rounds 2–4". **Reset filters** clears them.
4. Choose a **grid**: 6 × 3 for broad thirds, 12 × 8 for detail.
5. Click a zone, or Tab to it and press Enter, to see its **top 5 players**. Press Esc or × to close.

The pitch is always drawn with every team **attacking left to right**: own goal on the left, opponent's goal on the right, the top edge is the left touchline.

## Architecture

```mermaid
flowchart LR
  subgraph Client["React client (client/)"]
    UI["Components<br/>Pitch, ZoneCell, ZonePanel, FilterBar,<br/>MetricSelector, GridSelector, OnboardingGuide"]
    State["FilterContext<br/>(Observer: shared state)"]
    Hooks["Hooks<br/>useZones, useZonePlayers,<br/>useMetrics, useFilterOptions"]
    ApiClient["api/client.js"]
    EB["ErrorBoundary +<br/>reportError"]
    UI --> State
    UI --> Hooks --> ApiClient
  end
  subgraph Server["Express API (server/)"]
    MW["middleware<br/>request id + logs, helmet,<br/>rate limit, errors"]
    Routes["routes/"] --> Controllers["controllers/<br/>HTTP in and out"]
    Controllers --> Validation["validation/<br/>Zod rules"]
    Controllers --> Services["services/<br/>ZoneService"]
    Services --> Domain["domain/<br/>zone maths,<br/>MetricAggregatorFactory"]
    Services --> Provider["providers/<br/>CachedDataProvider →<br/>SeedDataProvider"]
    MW --> Routes
  end
  Provider --> Seed[("data/seed/*.json")]
  ApiClient -- "HTTPS, JSON" --> MW
  EB -- "POST /api/client-errors" --> MW
```

The client and API ship as **one Render web service**: Express answers `/api/*` and serves the built React app for everything else. That means one URL, no CORS setup and one deploy.

### Separation of concerns

| Layer         | Folder                                    | Responsibility                                                                                                 |
| ------------- | ----------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Data          | `server/src/data`, `server/src/providers` | Load and validate the seed files; serve teams, players and filtered events behind the `DataProvider` interface |
| Domain        | `server/src/domain`                       | Pure rules: which zone a point is in, which events each metric counts                                          |
| Service       | `server/src/services`                     | Business logic: rank players per zone; knows nothing about HTTP or where data comes from                       |
| Validation    | `server/src/validation`                   | Turn query strings into typed values or specific 400/404 errors                                                |
| Controller    | `server/src/controllers`                  | Read the request, call the service, send JSON                                                                  |
| Routes        | `server/src/routes`                       | Map URLs to controllers                                                                                        |
| Middleware    | `server/src/middleware`                   | Request ids and logs, one JSON error format for every failure                                                  |
| State         | `client/src/context`                      | Shared view state (metric, grid, filters, selection, heatmap)                                                  |
| Data fetching | `client/src/hooks`, `client/src/api`      | Loading, error and abort handling                                                                              |
| UI            | `client/src/components`                   | Presentational components that render props                                                                    |

### Key decisions

- **Seed data instead of scraping.** No free, licensed source of Brasileirão event data with pitch coordinates exists, and scraping breaks site terms and gets blocked. A deterministic generator gives realistic, stable data and stable tests; the `DataProvider` interface keeps the door open for a licensed API.
- **Server-side aggregation.** Counting about 67,000 events into zones takes a few milliseconds on the server; the client receives at most 96 small objects. Filtered event lists are cached.
- **Validation follows the data.** Valid teams and the round range come from the data provider, so a new season or club needs no code change.
- **Club badges instead of crests.** Official crests are trademarks and hot-linked images break; badges are drawn from club colours and a 3-letter code.
- **Coordinates 0 to 100** on both axes, so any grid size is a division (`col = floor(x × cols / 100)`), with points on the far edge kept in the last zone.
- **No external monitoring service.** Structured logs in Render, a detailed health check, a scheduled smoke test and browser error reporting cover the needs of a free deployment without another account or secret.

## Design patterns

The project uses five patterns. Each one is documented in a comment block in its source file.

### 1. Factory: one aggregator per metric

**Where:** `server/src/domain/metrics.js` (`MetricAggregatorFactory`, `PassAggregator`, `ShotAggregator`, `TackleAggregator`, `TouchAggregator`)

Every metric has its own counting rule: passes count only completed passes, shots count every attempt, tackles count only tackles that won the ball, touches count every on-ball action. The factory creates the right aggregator from a registry, so the zone service just calls `aggregator.counts(event)`.

**Why:** metrics were planned to grow, and they did. Adding tackles and touches in Sprint 2 took one class and one registry line each, with no change to the service or the client (the metric list comes from `GET /api/metrics`). Unknown metrics fail in one place, which gives the `400 INVALID_METRIC` error.

### 2. Strategy: where the data comes from

**Where:** `server/src/providers/DataProvider.js` (the interface), `SeedDataProvider.js` (today's strategy), `index.js` (`createDataProvider`, chosen by `DATA_PROVIDER`)

Services depend only on the `DataProvider` contract: `describe`, `getTeams`, `getTeam`, `getPlayer`, `getRoundRange`, `getEvents(filters)`.

**Why:** the biggest project risk (R1) is the data source. Isolating it behind one interface means a licensed football API can be added as `ApiDataProvider` and switched on with an environment variable, without touching services, controllers or the client. It also made the zone service easy to unit-test with a tiny hand-made dataset.

### 3. Decorator: caching without touching providers

**Where:** `server/src/providers/CachedDataProvider.js`

`CachedDataProvider` has the same interface as the provider it wraps and keeps the most recently used filtered event lists (LRU, 100 entries). `createDataProvider` wraps the seed provider in it.

**Why:** filtering about 67,000 events on every request is wasted work when users toggle the same filters. The decorator adds caching without changing any provider, and it would protect a rate-limited paid API the same way. Cache hits and misses show in `/api/health`.

### 4. Observer: shared view state in the client

**Where:** `client/src/context/FilterContext.jsx`

One reducer owns the view state (metric, grid, filters, selected zone, heatmap) and React Context broadcasts it. Every component that calls `useFilters()` is subscribed: when the user picks a team, the title, pitch, legend, filter bar and zone panel all update together.

**Why:** with five controls and four views depending on the same state, passing callbacks between components would have tangled them. Changes go through named actions, so the rules (keep `fromRound ≤ toRound`, clear the selection when the grid changes) live in one pure, unit-tested function.

### 5. MVC / layered architecture with an application factory

**Where:** `server/src/app.js` and the folders in [Separation of concerns](#separation-of-concerns)

The server splits into model (data + domain), controllers and routes; React components are the view. `createApp({ provider, clientDir, logger })` builds the Express app without starting it (dependency injection), and `server.js` is the only file that listens on a port.

**Why:** each layer can be tested on its own (the service with a fake provider, controllers through Supertest, the app with a fake client build), and replacing one layer does not ripple into the others.

## API

All responses are JSON. Base URL: `/api`. Every response has an `X-Request-Id` header.

| Method | Endpoint                     | Description                                                                   |
| ------ | ---------------------------- | ----------------------------------------------------------------------------- |
| GET    | `/api/health`                | Status, version, deployed commit, data and cache details; `503` when degraded |
| GET    | `/api/metrics`               | Metrics the client can offer                                                  |
| GET    | `/api/teams`                 | The 20 clubs with badge colours                                               |
| GET    | `/api/filters`               | Clubs (A–Z), positions and the round range, for the filter bar                |
| GET    | `/api/zones`                 | Leader and total of every zone                                                |
| GET    | `/api/zones/:zoneId/players` | Top players of one zone                                                       |
| POST   | `/api/client-errors`         | Browser error report (logged); answers `204`                                  |

Query parameters for both `/api/zones` endpoints:

| Parameter              | Required         | Values                                           | Default |
| ---------------------- | ---------------- | ------------------------------------------------ | ------- |
| `metric`               | yes              | `passes`, `shots`, `tackles`, `touches`          | none    |
| `cols`                 | no               | whole number 1–12                                | `6`     |
| `rows`                 | no               | whole number 1–8                                 | `4`     |
| `team`                 | no               | a club id, e.g. `flamengo` (see `/api/filters`)  | all     |
| `position`             | no               | `GK`, `DEF`, `MID`, `FWD`                        | all     |
| `fromRound`, `toRound` | no               | a round in the data (1–5), `fromRound ≤ toRound` | all     |
| `limit`                | no, players only | whole number 1–20                                | `5`     |

Empty values (`?team=`) mean "no filter". Zones are numbered row by row from the top-left corner (`zoneId = row × cols + col`).

Example: `GET /api/zones/9/players?metric=passes&team=santos&limit=3`

```json
{
  "metric": { "id": "passes", "label": "Completed passes", "unit": "passes" },
  "grid": { "cols": 6, "rows": 4 },
  "filters": { "teamId": "santos" },
  "source": "seed",
  "demo": true,
  "zone": { "zoneId": 9, "col": 3, "row": 1, "total": 81 },
  "players": [
    {
      "rank": 1,
      "playerId": "santos-07",
      "name": "Marcos Gomes",
      "position": "MID",
      "count": 43,
      "share": 53.1,
      "team": { "id": "santos", "name": "Santos", "code": "SAN", "...": "..." }
    },
    "... 2 more"
  ]
}
```

`GET /api/zones` returns the same envelope with `zones: [{ zoneId, col, row, total, leader }]`, where `leader` is `null` for an empty zone.

Every error has the same shape:

```json
{ "error": { "code": "INVALID_FILTER", "message": "Unknown team \"real-madrid\"." } }
```

| Status | Code                | When                                                                         |
| ------ | ------------------- | ---------------------------------------------------------------------------- |
| 400    | `INVALID_METRIC`    | `metric` missing or unknown                                                  |
| 400    | `INVALID_FILTER`    | Unknown `team` or `position`                                                 |
| 400    | `INVALID_QUERY`     | Grid size, rounds, `zoneId` or `limit` not valid; `details` lists the fields |
| 400    | `INVALID_REPORT`    | Malformed browser error report                                               |
| 404    | `ZONE_NOT_FOUND`    | `zoneId` outside the grid                                                    |
| 404    | `NOT_FOUND`         | Unknown API route                                                            |
| 413    | `PAYLOAD_TOO_LARGE` | Request body over 10 KB                                                      |
| 429    | `RATE_LIMITED`      | More than 100 requests a minute from one IP                                  |
| 500    | `INTERNAL_ERROR`    | Unexpected failure; includes `requestId` to find the log line                |

## Data

`npm run seed -w server` runs `server/scripts/generate-seed.js`, which writes four files to `server/data/seed/`:

| File           | Contents                                                             |
| -------------- | -------------------------------------------------------------------- |
| `teams.json`   | The 20 clubs of Série A 2026 with badge colours                      |
| `players.json` | 14 fictional players per club (GK, DEF, MID, FWD)                    |
| `matches.json` | Rounds 1 to 5: every club plays once per round                       |
| `events.json`  | About 67,000 passes, shots, tackles and touches with x/y coordinates |

Each player's actions cluster around their position (full-backs on the flanks, strikers' shots inside the box). The generator uses a fixed random seed, so the output is identical on every run. The server validates all four files with Zod at start-up and refuses to start, with a clear message, if anything is wrong.

## Testing

```bash
npm test                # unit + integration (server and client)
npm run test:coverage   # the same, with coverage
npm run test:e2e        # end-to-end in a real browser
```

| Level                | Tools                                      | What is covered                                                                                                                                                                                           |
| -------------------- | ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit (server)        | Vitest                                     | Zone maths (edges and borders), each metric rule, the factory, providers and the cache decorator (hits, LRU eviction), tie-breaking, seed validation, logger, error handler                               |
| Integration (server) | Vitest + Supertest                         | Every endpoint: success, every filter, top 5, grid sizes; every error path (400 / 404 / 413 / 429 / 500 / 503); request ids and log levels; client error reports; serving the client build                |
| Unit (client)        | Vitest + React Testing Library             | Reducer rules, pitch, compact zones, heatmap scale, zone panel states, selectors, onboarding, error boundary, error reporting, API client errors                                                          |
| Integration (client) | Vitest + mocked `fetch`                    | The whole app: load, switch metric, filters and reset, grid, top 5 and Esc, heatmap toggle, onboarding, error + retry                                                                                     |
| End-to-end           | Playwright (Chromium, desktop and Pixel 7) | The production build in a real browser: first visit, metric + zone + top 5 by mouse and keyboard, filters, round rules, grids, no horizontal scrolling, network failure and recovery, API error responses |
| Smoke (live)         | `scripts/smoke-test.js`                    | Health, zones, filters, top 5, error handling and home page of the deployed app                                                                                                                           |

**Results at v1.0.0:** 171 unit and integration tests (server 105, client 66) and 20 end-to-end runs (10 tests on desktop and on a phone), all passing.

| Coverage | Lines | Branches | Functions |
| -------- | ----- | -------- | --------- |
| Server   | 99.7% | 95.2%    | 99.1%     |
| Client   | 98.9% | 94.9%    | 96.6%     |

CI fails if server coverage drops below 80% lines or 70% branches. Failed tests print the expected and received values, and failed end-to-end runs upload a Playwright trace and screenshots as a workflow artifact.

How to investigate failures and the bugs found during development are in **[docs/debugging.md](docs/debugging.md)**.

## CI/CD and deployment

Full details: **[docs/ci-cd.md](docs/ci-cd.md)**.

```mermaid
flowchart LR
  PR["Pull request<br/>feature → develop"] --> CI["CI<br/>audit, lint, format,<br/>171 tests + coverage,<br/>build, 20 E2E runs"]
  CI -- "green + review" --> Dev["develop"]
  Dev -- "release PR" --> Main["main"]
  Main --> Render["Render builds<br/>and deploys"]
  Render --> Health["Health check<br/>/api/health"]
  Main --> DC["Deploy check:<br/>wait for commit live,<br/>then smoke test"]
  Health --> Live(("Live app"))
  DC -. verifies .-> Live
```

- **Git workflow:** `main` (production) ← `develop` (integration) ← one `feature/FSB-<n>-…` branch per Jira story, merged through reviewed pull requests with Conventional Commit messages tagged with the Jira key.
- **CI** (`.github/workflows/ci.yml`) runs on every pull request and push to `main`/`develop`, in two jobs: _Lint, test and build_ (npm audit, ESLint, Prettier, Vitest with coverage gates, Vite build) and _End-to-end tests_ (Playwright). Branch protection requires both.
- **CD:** `render.yaml` defines the service. Every commit on `main` deploys automatically; a GitHub ruleset lets only pull requests whose CI passed reach `main`. Render switches traffic only once `/api/health` answers.
- **Deploy check** (`.github/workflows/deploy-check.yml`): after each push to `main` it waits until `/api/health` reports the new commit, then smoke-tests the live site, so a failed deploy turns the run red.
- **Smoke test** (`.github/workflows/smoke-test.yml`): every 6 hours as an uptime monitor, or on demand from the Actions tab.

**How the automation helps:** every change is linted, tested at three levels and built the same way before it can merge, so `main` is always releasable; nobody deploys by hand, so a release is just a merged pull request; and the deploy check confirms the change is really live and working, instead of assuming it.

### Deploying your own copy

1. Sign in to [Render](https://render.com) with GitHub.
2. **New → Blueprint**, pick your fork and confirm. Render reads `render.yaml` and creates the `football-stats` web service on the free plan.
3. The first deploy runs `npm ci --include=dev && npm run build`, then `npm start`.
4. Update `APP_URL` in `.github/workflows/deploy-check.yml` and the default URL in `smoke-test.yml` to your service's URL.

## Monitoring and error handling

| What           | How                                                                                                                                                                                    |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Request logs   | One JSON line per request (method, path, status, duration, request id) in Render's **Logs** tab; 5xx as `error`, 4xx as `warn`                                                         |
| Request ids    | `X-Request-Id` on every response; 500 errors include `requestId` so a report can be matched to its log line                                                                            |
| Health         | `/api/health`: version, commit, environment, uptime, data counts, cache stats; `503 degraded` if the data provider fails, so Render keeps the old version                              |
| Browser errors | An error boundary shows a reload screen instead of a blank page; render errors, script errors and unhandled rejections are posted to `/api/client-errors` and logged as `client error` |
| Uptime         | The scheduled smoke test checks the live app every 6 hours; GitHub emails the owner when it fails                                                                                      |
| Deploys        | The deploy check workflow confirms each release is live                                                                                                                                |
| Input errors   | Every invalid request gets a specific 4xx code and message (see [API](#api)); the UI shows friendly messages with a retry button                                                       |

## Troubleshooting

| Problem                                                                                     | Fix                                                                                                                                              |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm ci` fails, or Vite says Node is too old                                                | Install Node 22 (`nvm install 22`, or nvm-windows on Windows), then run `npm ci` again                                                           |
| `Error: listen EADDRINUSE :3001` or `:5173`                                                 | Another process uses the port. Stop it, or use another port: `PORT=3002 npm run dev -w server` (and update the proxy in `client/vite.config.js`) |
| The page says "Could not reach the server"                                                  | The API is not running. Start both apps with `npm run dev`, not only the client                                                                  |
| The live app takes up to a minute to load the first time                                    | Free Render instances sleep after 15 minutes idle; the first request wakes them up                                                               |
| The server stops with `Seed data invalid in events.json …`                                  | A seed file was edited by hand. Run `npm run seed -w server` to regenerate it                                                                    |
| `Unknown DATA_PROVIDER "…"` at start-up                                                     | `DATA_PROVIDER` is set to a provider that does not exist. Remove it, or set it to `seed`                                                         |
| A filter or grid change shows `400 INVALID_FILTER` / `INVALID_QUERY`                        | The URL was edited by hand. Check the values in the [API](#api) table; `/api/filters` lists valid teams and rounds                               |
| `npm run test:e2e` says the browser is missing                                              | Run `npx playwright install chromium` once                                                                                                       |
| `npm run test:e2e` fails with "port 3100 already in use"                                    | A previous run is still up. Stop it, or let Playwright reuse it locally                                                                          |
| `npm run format:check` fails after editing on Windows                                       | Run `npm run format`. `.gitattributes` keeps line endings as LF                                                                                  |
| `package-lock.json` changes after `npm install` with no new package                         | A different npm version rewrote metadata. Discard it (`git restore package-lock.json`) and use `npm ci`                                          |
| Errors about `@rollup/rollup-…` or `esbuild` after copying `node_modules` between computers | Delete `node_modules` and run `npm ci` on that computer                                                                                          |
| The guide shows on every visit                                                              | The browser blocks site storage (private window or strict settings), so the "closed" flag cannot be saved                                        |
| Something fails on the live site                                                            | Find the `X-Request-Id` in the browser's Network tab, then search for it in Render → Logs. See [docs/debugging.md](docs/debugging.md)            |

## Known limitations and future work

**Limitations**

- **Simulated data:** players and numbers are generated, not real statistics, and cover rounds 1 to 5 only.
- **Free hosting:** cold starts of up to a minute after 15 idle minutes; one instance, so the cache is per instance.
- **Logs** live in Render's log viewer only; there is no long-term log storage or alerting beyond the scheduled smoke test.
- **No user accounts:** nothing is saved per user except the onboarding flag in the browser.

**Future work**

- A licensed live data provider (`ApiDataProvider`) and PostgreSQL storage behind the existing `DataProvider` interface.
- Per-90 statistics and expected-goals (xG) zones; head-to-head player comparison.
- Shareable pitch images and URLs that keep the chosen filters.
- Accounts with watchlists for Cartola FC managers.

## Project management

Planning, stories and sprints live in the [Jira project (FSB)](https://my-team-zi6lrqaa.atlassian.net/jira/software/projects/FSB/boards/34): 4 epics, 20 user stories and tasks with acceptance criteria, across three sprints.

| Sprint                      | Goal                                                                                      | Stories                          |
| --------------------------- | ----------------------------------------------------------------------------------------- | -------------------------------- |
| 1: Core Functionality (MVP) | Deployed pitch with zone leaders for passes and shots; CI on every PR                     | FSB-5 to FSB-11                  |
| 2: Feature Development      | Filters, grid sizes, top 5, heatmap, onboarding, data provider layer, dependency upgrades | FSB-12 to FSB-19, FSB-23, FSB-24 |
| 3: Testing and Deployment   | Monitoring, end-to-end tests, deploy verification, documentation                          | FSB-20 to FSB-22                 |

## Author

Felipe Garcia, Software Development final project, Madonna University, Fall 2026.
