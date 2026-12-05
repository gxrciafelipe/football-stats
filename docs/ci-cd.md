# CI/CD

How code gets from a feature branch to the live site, what each automated step checks, and why it helps.

## The pipeline

```mermaid
sequenceDiagram
  participant Dev as Developer
  participant GH as GitHub
  participant CI as GitHub Actions
  participant R as Render
  Dev->>GH: push feature/FSB-n branch, open PR into develop
  GH->>CI: CI workflow (2 jobs)
  CI-->>GH: Lint, test and build ✔ / End-to-end tests ✔
  Dev->>GH: review, merge PR (branch protection requires both checks)
  Dev->>GH: release PR develop → main, merge
  GH->>R: push to main
  R->>R: npm ci --include=dev && npm run build, npm start
  R->>R: wait for /api/health, then switch traffic
  GH->>CI: Deploy check workflow (push to main)
  CI->>R: poll /api/health until commit = merged sha
  CI->>R: smoke test the live site
```

## Workflows

| Workflow     | File                                 | Trigger                                                    | What it does                                                                                                                 |
| ------------ | ------------------------------------ | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| CI           | `.github/workflows/ci.yml`           | Every pull request to `main`/`develop`, every push to them | Two jobs, below                                                                                                              |
| Deploy check | `.github/workflows/deploy-check.yml` | Every push to `main`, or by hand                           | Waits until `/api/health` on the live site reports the pushed commit (up to 25 minutes), then runs the smoke test against it |
| Smoke test   | `.github/workflows/smoke-test.yml`   | Every 6 hours, or by hand (with any URL)                   | Health, zones, filters, top 5, error handling and home page of the live app; GitHub emails the owner on failure              |

### CI job 1: Lint, test and build

1. `npm ci`: clean install of exactly what `package-lock.json` lists.
2. `npm audit --audit-level=high`: fails on known high or critical vulnerabilities.
3. `npm run lint`: ESLint on server, client, scripts and tests.
4. `npm run format:check`: Prettier formatting.
5. `npm run test:coverage`: 171 Vitest unit and integration tests; fails if server coverage drops below 80% lines / 70% branches. Coverage reports are uploaded as the `coverage` artifact.
6. `npm run build`: the production client build must succeed.

### CI job 2: End-to-end tests

1. `npm ci` and `npx playwright install --with-deps chromium`.
2. `npm run test:e2e`: builds the client, starts the production server (`NODE_ENV=production` on port 3100) and runs the Playwright suite in Chromium at desktop size and on a Pixel 7 (20 runs).
3. On failure, uploads the `playwright-report` artifact with traces and screenshots, and retries once to rule out a flaky network.

Both jobs use the Node version in `.nvmrc`, cache npm downloads, and cancel an older run when a newer commit arrives on the same branch.

## Deployment (Render)

`render.yaml` is a Render Blueprint: infrastructure as code for one free Node web service.

| Setting                    | Value                                   | Why                                                                                                                                                                                                                                                                      |
| -------------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `branch`                   | `main`                                  | Only reviewed, released code is deployed                                                                                                                                                                                                                                 |
| `buildCommand`             | `npm ci --include=dev && npm run build` | Reproducible install; Vite is a dev dependency                                                                                                                                                                                                                           |
| `startCommand`             | `npm start`                             | Express serves the API and the built client                                                                                                                                                                                                                              |
| `healthCheckPath`          | `/api/health`                           | Render switches traffic only when the new version is healthy, and keeps the old one if it answers 503                                                                                                                                                                    |
| `autoDeployTrigger`        | `commit`                                | Every commit on `main` deploys. The ruleset already lets only pull requests with passing CI reach `main`. (`checksPass` was tried first: Render then waits for the Deploy check workflow, which waits for Render, so nothing deploys; see bug 14 in the debugging guide) |
| `NODE_VERSION`, `NODE_ENV` | `22`, `production`                      | Same Node major as CI and development                                                                                                                                                                                                                                    |

No secrets are needed: the repository is public, Render reads it through its GitHub app, and the workflows only call the public site.

## Branch protection (GitHub settings)

Settings → Branches → rules for `main` and `develop`:

- Require a pull request before merging.
- Require status checks to pass: **Lint, test and build** and **End-to-end tests**.
- Direct pushes are blocked, so `develop` catches up with `main` through a pull request too.
- The default branch is `develop`, so new pull requests target it automatically; release pull requests target `main`.

## How the automation improves the workflow

- **Every change gets the same checks.** Nobody has to remember to run lint, tests or a build; a pull request cannot merge until a clean machine has done it.
- **Bugs are caught at the cheapest level.** Unit tests point at the broken function, integration tests at the broken endpoint, end-to-end tests at the broken user flow. The `npm audit` step catches vulnerable dependencies as soon as they are published.
- **`main` is always deployable.** Only pull requests whose CI passed can reach `main`, and Render deploys every commit there, so a release is just a merged pull request, with no manual steps that could be forgotten or done differently each time.
- **Deploys are verified, not assumed.** The deploy check confirms that the exact commit is live and working, and the scheduled smoke test notices if the site breaks later.
- **Failures are easy to investigate.** Coverage reports, Playwright traces and screenshots are attached to the failed run, and the logs carry request ids ([debugging guide](debugging.md)).

## When something fails

| Failure                      | What to do                                                                                                             |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| CI: audit                    | `npm audit`, then `npm audit fix` or upgrade the package; run the tests                                                |
| CI: lint or format           | `npm run lint` locally; `npm run format` fixes formatting                                                              |
| CI: tests or coverage        | Re-run the failing test locally ([focused tests](debugging.md#focused-tests)); add tests if coverage dropped           |
| CI: end-to-end               | Download the `playwright-report` artifact and open the trace                                                           |
| Deploy check times out       | Render → Events: the build or the health check failed; Render → Logs for the error. The previous version keeps running |
| Smoke test fails on schedule | Open `/api/health`; check Render → Logs around that time                                                               |
