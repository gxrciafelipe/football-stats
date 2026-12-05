/**
 * Minimal structured logger: one JSON object per line on stdout/stderr.
 *
 * Render's log viewer (and any log tool) can search and filter JSON lines by field, e.g.
 * every request slower than 500 ms or everything with one requestId. Levels below the
 * configured one are dropped; tests run with level "silent".
 */
const LEVELS = { debug: 10, info: 20, warn: 30, error: 40, silent: 100 };

/** Turns Error objects into plain fields; JSON.stringify would drop message and stack. */
function serialise(fields) {
  const out = {};
  for (const [key, value] of Object.entries(fields)) {
    out[key] =
      value instanceof Error
        ? { name: value.name, message: value.message, stack: value.stack }
        : value;
  }
  return out;
}

/**
 * @param {{ level?: string, write?: (line: string, level: string) => void, now?: () => Date }} [options]
 */
export function createLogger({ level = 'info', write, now = () => new Date() } = {}) {
  const threshold = LEVELS[level] ?? LEVELS.info;
  const output =
    write ??
    ((line, lineLevel) =>
      (lineLevel === 'error' ? process.stderr : process.stdout).write(`${line}\n`));

  const log =
    (lineLevel) =>
    (msg, fields = {}) => {
      if (LEVELS[lineLevel] < threshold) return;
      output(
        JSON.stringify({ time: now().toISOString(), level: lineLevel, msg, ...serialise(fields) }),
        lineLevel,
      );
    };

  return { level, debug: log('debug'), info: log('info'), warn: log('warn'), error: log('error') };
}

/** The app-wide logger. LOG_LEVEL overrides the default ("silent" under tests). */
export const logger = createLogger({
  level: process.env.LOG_LEVEL || (process.env.NODE_ENV === 'test' ? 'silent' : 'info'),
});
