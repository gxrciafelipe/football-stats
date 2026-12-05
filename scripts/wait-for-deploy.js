/**
 * Waits until a deployed instance reports a given commit in GET /api/health.
 *
 * Usage: node scripts/wait-for-deploy.js <base-url> <commit-sha> [timeout-minutes]
 *
 * Render sets RENDER_GIT_COMMIT for each deploy and the health endpoint echoes it as
 * `commit`. CI runs first (about 3-5 minutes), then Render builds and deploys
 * (another 3-5 minutes), so the default wait is 25 minutes, checking every 20 seconds.
 * Exits 0 once the commit is live, 1 on timeout.
 */
const [baseUrl, expected, minutes = '25'] = process.argv.slice(2);
if (!baseUrl || !expected) {
  console.error('Usage: node scripts/wait-for-deploy.js <base-url> <commit-sha> [timeout-minutes]');
  process.exit(2);
}

const deadline = Date.now() + Number(minutes) * 60_000;
const INTERVAL_MS = 20_000;
const short = (sha) => String(sha).slice(0, 7);

console.log(`Waiting for ${baseUrl} to run commit ${short(expected)}...`);

for (let attempt = 1; Date.now() < deadline; attempt += 1) {
  let seen = 'unreachable';
  try {
    const res = await fetch(`${baseUrl.replace(/\/$/, '')}/api/health`, {
      signal: AbortSignal.timeout(60_000), // a sleeping free instance can take ~1 minute to wake
    });
    const body = await res.json();
    seen = body.commit ?? 'unknown';
    if (res.ok && seen === expected) {
      console.log(`Live: commit ${short(seen)}, version ${body.version} (attempt ${attempt}).`);
      process.exit(0);
    }
  } catch (error) {
    seen = `error: ${error.message}`;
  }
  console.log(`Attempt ${attempt}: live commit is ${short(seen)}; waiting...`);
  await new Promise((resolve) => setTimeout(resolve, INTERVAL_MS));
}

console.error(`Timed out: ${short(expected)} was not live after ${minutes} minutes.`);
console.error('Check the deploy in the Render dashboard (Events and Logs tabs).');
process.exit(1);
