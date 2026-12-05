# Debugging guide

How to find out what went wrong in Brasileirão Action Zones, locally or in production, and a log of the real bugs found while building it.

## Where to look first

| Symptom                                  | Start with                                                                                                                            |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| A test fails                             | The test output: Vitest prints expected vs received and the failing line. Re-run only that test (see [Focused tests](#focused-tests)) |
| An end-to-end test fails in CI           | The `playwright-report` artifact of the failed CI run: open its trace (see [Playwright traces](#playwright-traces))                   |
| The page shows "Couldn't load the pitch" | Browser DevTools → **Network**: the failing `/api/...` request, its status and its JSON `error.code`                                  |
| The page shows "Something went wrong"    | DevTools → **Console**, and the `client error` line in the server log                                                                 |
| An API call returns 4xx                  | The `error.code` and `error.message` (and `details`) in the response: the request itself is invalid ([error codes](../README.md#api)) |
| An API call returns 500                  | The `requestId` in the response, then the matching `request failed` / `unhandled error` lines in the server log                       |
| The live site is down or slow            | `/api/health`, then Render → **Events** (deploys) and **Logs**                                                                        |
| A merge to `main` did not show up live   | The **Deploy check** workflow run for that commit, then Render → **Events**                                                           |

## Tools

### Server logs

The server writes one JSON object per line (`server/src/logger.js`):

```json
{
  "time": "2026-12-04T20:40:01.357Z",
  "level": "info",
  "msg": "request",
  "requestId": "53c0389e-…",
  "method": "GET",
  "path": "/api/zones?metric=passes&cols=6&rows=4",
  "status": 200,
  "durationMs": 22.9
}
```

- **Locally**, `npm run dev` prints them in the terminal. Show health checks and other debug lines with `LOG_LEVEL=debug npm run dev -w server`.
- **In production**, open Render → the `football-stats` service → **Logs** and search for any field value: a request id, `"level":"error"`, `client error`, `"status":500`.
- Levels: `error` (5xx responses, unhandled errors, browser errors), `warn` (4xx responses), `info` (other requests, start-up, shutdown), `debug` (health checks).

### Request ids

Every response has an `X-Request-Id` header (DevTools → Network → the request → Headers), and 500 responses also carry it in `error.requestId`. Search for that id in the logs to find exactly what happened to that request. A caller can send its own `X-Request-Id` (8–64 letters, digits or dashes) to follow a request through.

### Health check

`GET /api/health` shows whether the app is up and which build is running:

```json
{
  "status": "ok",
  "version": "1.0.0",
  "commit": "b556e0d…",
  "environment": "production",
  "uptimeSeconds": 3605,
  "data": {
    "source": "seed",
    "demo": true,
    "teams": 20,
    "events": 66712,
    "rounds": { "min": 1, "max": 5 }
  },
  "cache": { "hits": 120, "misses": 9, "entries": 9 }
}
```

- `commit` tells you which deploy is live (compare it with the GitHub commit).
- `status: "degraded"` with HTTP 503 means the data provider failed; the log has a `health check: data provider failed` line with the error.
- A low `uptimeSeconds` right after an idle period means the free instance just woke up (cold start).

### Browser errors

Errors in the browser are reported to the server (`client/src/utils/reportError.js`) and logged as `client error` with `source` (`boundary` = a React render error, `window` = a script error, `promise` = an unhandled rejection), message, stack, page URL and user agent. Locally they also appear in DevTools → Console.

### VS Code debugger

`.vscode/launch.json` has three setups (Run and Debug panel):

- **Debug server**: starts the API with breakpoints and `LOG_LEVEL=debug`. Run the client separately with `npm run dev -w client`.
- **Debug server test (current file)** / **Debug client test (current file)**: runs the open test file under the debugger, so breakpoints in tests and source code stop.

### Focused tests

```bash
npx vitest run --root server tests/api.test.js            # one file
npx vitest run --root server -t "rejects an unknown team"  # tests whose name matches
npx vitest --root client                                   # watch mode while fixing
```

Temporarily changing `it(` to `it.only(` runs one test in a file (CI rejects committed `.only` in end-to-end tests).

### Playwright traces

```bash
npx playwright test --ui                         # watch the tests run, step by step
npx playwright test -g "filters by team"         # one test
npx playwright show-trace test-results/…/trace.zip
```

A failed run keeps a trace (DOM snapshots, network, console for every step) and a screenshot in `test-results/`. In CI they are in the `playwright-report` artifact of the failed run.

### Smoke test against any URL

```bash
npm run smoke -- http://localhost:3001
npm run smoke -- https://football-stats-ghmj.onrender.com
```

It checks health, zones, filters, top 5, error handling and the home page, and prints PASS/FAIL per check.

## Common issues and how to resolve them

| Issue                                                           | Cause                                                                            | Resolution                                                                                     |
| --------------------------------------------------------------- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `Seed data invalid in events.json at "rows.123.3"` at start-up  | A seed file was edited by hand or corrupted                                      | `npm run seed -w server` regenerates identical files                                           |
| `Unknown DATA_PROVIDER "x"` at start-up                         | Wrong `DATA_PROVIDER` value                                                      | Remove the variable or set it to `seed`                                                        |
| Every API call returns 429                                      | More than 100 requests a minute from one IP, often a loop in client code         | Check the Network tab for repeated requests; the limit resets after a minute                   |
| The pitch never finishes loading                                | The API is not running or the Vite proxy points to the wrong port                | Start both apps with `npm run dev`; check `client/vite.config.js`                              |
| The live site answers after ~1 minute                           | Free Render instance waking up                                                   | Expected after 15 idle minutes; the scheduled smoke test keeps a record                        |
| A merged change is not live                                     | CI failed on `main`, so Render skipped the deploy, or the build failed on Render | Check the CI run on `main`, then the Deploy check run and Render → Events                      |
| CI `npm audit` step fails                                       | A dependency has a newly published vulnerability                                 | Run `npm audit`, then `npm audit fix` (or upgrade the package), and test                       |
| Client tests fail with `Cannot find package 'vitest'`           | Vitest installed inside a workspace instead of the repo root                     | Keep `vitest` in the root `devDependencies` and run `npm ci`                                   |
| `format:check` fails on Windows                                 | CRLF line endings                                                                | `npm run format`; `.gitattributes` keeps LF in the repository                                  |
| GitHub says a pull request "has conflicts" with no real overlap | The PR targets `main` while its branch came from `develop` (or the reverse)      | Retarget the PR to `develop` (Edit → base), or rebuild the branch from an up-to-date `develop` |

## Bug log

Real bugs found while building the project, how they were found and fixed, and what now prevents them.

| #   | Sprint | Symptom                                                                                                              | How it was found                                           | Root cause                                                                                                                                                              | Fix and prevention                                                                                              |
| --- | ------ | -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| 1   | 1      | PR #2 could not merge: conflict in `server/vitest.config.js`                                                         | GitHub pull request page                                   | PR #1 was merged into `main` (GitHub's default base), while the PR #2 branch was created from `develop`, which did not have PR #1                                       | Fast-forwarded `develop`, rebuilt the branch from it and retargeted the PR; the default branch is now `develop` |
| 2   | 1      | `npm run test:coverage` failed at the project-setup commit                                                           | Running every commit's checks before opening PRs           | Coverage thresholds were added before the tests that met them                                                                                                           | Moved the thresholds into the CI commit, together with the error handler tests                                  |
| 3   | 1      | A missing static file (`/assets/missing.js`) returned 500 instead of 404                                             | Supertest test "answers a missing asset with 404"          | The error handler treated every non-`ApiError` as a 500, including Express's own 404                                                                                    | 4xx errors from Express middleware keep their status (`errorHandler.test.js`)                                   |
| 4   | 1      | Files saved by a desktop tool into the repo folder were committed                                                    | Reviewing the repository on GitHub                         | `git add -A` picked up an untracked folder                                                                                                                              | Removed it and added the folder to `.gitignore`                                                                 |
| 5   | 2      | `npm audit` reported critical and high vulnerabilities                                                               | Running `npm install` locally                              | Outdated Vitest dependency chain, Zod 3, cross-spawn and ws                                                                                                             | Upgraded Zod to v4 and Vitest to v5, applied `npm audit fix` (FSB-24); CI now runs `npm audit`                  |
| 6   | 2      | Client tests failed with `Cannot find package 'vitest'` after the upgrade                                            | Test run                                                   | Installing Vitest into both workspaces left it out of the root `node_modules`, where `@testing-library/jest-dom` looks                                                  | Vitest lives in the root `devDependencies`                                                                      |
| 7   | 2      | Filtering to round 1 titled the pitch "Rounds 1–1"                                                                   | Unit test of `describeFilters`                             | A number (`rounds.min`) was compared with a string from the `<select>`                                                                                                  | Compare both as strings; the test expects "Round 1"                                                             |
| 8   | 2      | On phones the four metric buttons ran off the screen (horizontal scrolling)                                          | Screenshot at 390 px                                       | The segmented control could not wrap                                                                                                                                    | It wraps on narrow screens; an end-to-end test checks there is no horizontal scrolling                          |
| 9   | 2      | Top-5 bars all looked almost empty                                                                                   | Screenshot review                                          | Bars showed each player's share of the zone (about 3%) against 100%                                                                                                     | Bars scale to the zone leader; the exact share is printed                                                       |
| 10  | 2      | Onboarding "Next" could not be clicked on step 2                                                                     | Playwright: "zone button intercepts pointer events"        | The highlighted pitch was lifted to `z-index: 1001`, above the card, which sat inside the `z-index: 1000` backdrop's stacking context                                   | The card is its own layer (`z-index: 1002`); unit and end-to-end tests click through every step                 |
| 11  | 2      | On step 3 the guide card covered the panel it described                                                              | Screenshot review                                          | The card was always at the bottom of the screen                                                                                                                         | Steps can place the card at the top (`placement: 'top'`)                                                        |
| 12  | 3      | Health checks were logged at `info`, flooding the logs with Render's pings                                           | Unit test "logs … health checks at debug level"            | When a response finishes, Express has rewritten `req.path` to `/health`                                                                                                 | The path is read from `req.originalUrl` when the request starts                                                 |
| 13  | 3      | Ranking bars did not line up from row to row                                                                         | Documentation screenshots                                  | Each row is its own grid and the count column was sized to its text                                                                                                     | The count column has a fixed width                                                                              |
| 14  | 3      | After the v1.0.0 release, the Deploy check waited 25 minutes and failed; the live site stayed on the previous commit | The Deploy check log: "live commit is 249093a; waiting..." | Render's `autoDeployTrigger: checksPass` waits for every GitHub check on the commit, including the Deploy check workflow, which itself waits for the deploy: a deadlock | `autoDeployTrigger: commit`; testing before `main` is enforced by the ruleset's required checks instead         |
