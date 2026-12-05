import { vi } from 'vitest';
import {
  MAX_REPORTS,
  reportError,
  resetErrorReports,
  setupGlobalErrorReporting,
} from './reportError.js';

describe('reportError', () => {
  beforeEach(() => {
    resetErrorReports();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true })),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it('posts the error to /api/client-errors', () => {
    const error = new TypeError('zones is undefined');
    expect(reportError(error, 'boundary')).toBe(true);

    const [url, options] = fetch.mock.calls[0];
    expect(url).toBe('/api/client-errors');
    expect(options).toMatchObject({ method: 'POST', keepalive: true });
    expect(JSON.parse(options.body)).toMatchObject({
      message: 'zones is undefined',
      source: 'boundary',
      stack: expect.stringContaining('TypeError'),
      url: expect.any(String),
      userAgent: expect.any(String),
    });
  });

  it('sends each message once and at most MAX_REPORTS in total', () => {
    expect(reportError(new Error('same'), 'window')).toBe(true);
    expect(reportError(new Error('same'), 'window')).toBe(false);
    for (let i = 0; i < MAX_REPORTS + 5; i += 1) reportError(`error ${i}`, 'window');
    expect(fetch).toHaveBeenCalledTimes(MAX_REPORTS);
  });

  it('accepts non-Error values and never throws when sending fails', () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('offline'))),
    );
    expect(reportError('plain string', 'promise')).toBe(true);
    expect(reportError(undefined, 'promise')).toBe(true);

    vi.stubGlobal('fetch', () => {
      throw new Error('no fetch');
    });
    expect(() => reportError(new Error('x'), 'window')).not.toThrow();
  });

  it('reports script errors and unhandled rejections from the window', () => {
    const target = new EventTarget();
    const stop = setupGlobalErrorReporting(target);

    target.dispatchEvent(Object.assign(new Event('error'), { error: new Error('script broke') }));
    target.dispatchEvent(
      Object.assign(new Event('unhandledrejection'), { reason: 'promise broke' }),
    );
    stop();
    target.dispatchEvent(Object.assign(new Event('error'), { error: new Error('after stop') }));

    const sources = fetch.mock.calls.map(([, options]) => JSON.parse(options.body).source);
    expect(sources).toEqual(['window', 'promise']);
  });
});
