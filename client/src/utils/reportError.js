/**
 * Sends browser errors to the server (POST /api/client-errors), where they are logged
 * next to the server's own logs: error tracking without a third-party service (FSB-20).
 *
 * Reporting must never cause new problems, so it is best-effort: failures are ignored,
 * the same message is sent only once per page load, and at most MAX_REPORTS are sent.
 */
const API_BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');
export const MAX_REPORTS = 10;

const sent = new Set();

/** Forgets what was sent; for tests. */
export function resetErrorReports() {
  sent.clear();
}

/**
 * @param {unknown} error what was thrown (Error, string or anything else)
 * @param {'boundary'|'window'|'promise'} source where it was caught
 * @returns {boolean} whether a report was sent
 */
export function reportError(error, source) {
  const message = String(error?.message ?? error ?? 'Unknown error').slice(0, 500);
  if (sent.has(message) || sent.size >= MAX_REPORTS) return false;
  sent.add(message);

  const report = {
    message,
    source,
    stack: typeof error?.stack === 'string' ? error.stack.slice(0, 4000) : undefined,
    url: window.location.href.slice(0, 500),
    userAgent: navigator.userAgent.slice(0, 300),
  };

  try {
    fetch(`${API_BASE}/api/client-errors`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(report),
      keepalive: true, // still delivered if the page is closing
    }).catch(() => {});
  } catch {
    // fetch itself unavailable: nothing more we can do
  }
  return true;
}

/** Reports errors no component caught: script errors and unhandled promise rejections. */
export function setupGlobalErrorReporting(target = window) {
  const onError = (event) => reportError(event.error ?? event.message, 'window');
  const onRejection = (event) => reportError(event.reason, 'promise');
  target.addEventListener('error', onError);
  target.addEventListener('unhandledrejection', onRejection);
  return () => {
    target.removeEventListener('error', onError);
    target.removeEventListener('unhandledrejection', onRejection);
  };
}
