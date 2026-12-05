import { vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createDataProvider } from '../src/providers/index.js';
import { createLogger } from '../src/logger.js';
import { logger as appLogger } from '../src/logger.js';

const provider = createDataProvider();

/** An app whose request logs are captured instead of printed. */
function appWithLogs() {
  const lines = [];
  const logger = createLogger({ level: 'debug', write: (line) => lines.push(JSON.parse(line)) });
  return { app: createApp({ provider, logger }), lines };
}

describe('GET /api/health (FSB-20)', () => {
  it('reports version, commit, environment, data and cache', async () => {
    const res = await request(createApp({ provider })).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      status: 'ok',
      version: expect.any(String),
      commit: expect.any(String),
      environment: expect.any(String),
      uptimeSeconds: expect.any(Number),
      data: { source: 'seed', demo: true, teams: 20, rounds: { min: 1, max: 5 } },
      cache: { hits: expect.any(Number), misses: expect.any(Number), entries: expect.any(Number) },
    });
    expect(res.body.data.events).toBeGreaterThan(60000);
  });

  it('answers 503 "degraded" when the data provider fails', async () => {
    const broken = createDataProvider({ cache: false });
    broken.getEvents = () => {
      throw new Error('disk gone');
    };
    const spy = vi.spyOn(appLogger, 'error').mockImplementation(() => {});

    const res = await request(createApp({ provider: broken })).get('/api/health');

    expect(res.status).toBe(503);
    expect(res.body).toMatchObject({
      status: 'degraded',
      data: { error: 'Data provider unavailable' },
    });
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });
});

describe('request ids and request logs (FSB-20)', () => {
  it('gives every response an X-Request-Id and logs the request', async () => {
    const { app, lines } = appWithLogs();
    const res = await request(app).get('/api/metrics');

    expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    expect(lines).toContainEqual(
      expect.objectContaining({
        level: 'info',
        msg: 'request',
        method: 'GET',
        path: '/api/metrics',
        status: 200,
        requestId: res.headers['x-request-id'],
        durationMs: expect.any(Number),
      }),
    );
  });

  it("reuses a caller's safe request id but replaces an unsafe one", async () => {
    const { app } = appWithLogs();
    const kept = await request(app).get('/api/health').set('X-Request-Id', 'abc-12345678');
    const replaced = await request(app).get('/api/health').set('X-Request-Id', 'bad id <script>');

    expect(kept.headers['x-request-id']).toBe('abc-12345678');
    expect(replaced.headers['x-request-id']).not.toBe('bad id <script>');
  });

  it('logs rejected requests as warnings and health checks at debug level', async () => {
    const { app, lines } = appWithLogs();
    await request(app).get('/api/zones?metric=nope');
    await request(app).get('/api/health');

    expect(lines).toContainEqual(
      expect.objectContaining({ level: 'warn', msg: 'request rejected', status: 400 }),
    );
    expect(lines).toContainEqual(expect.objectContaining({ level: 'debug', msg: 'health check' }));
  });

  it('logs server errors as errors', async () => {
    const { lines } = appWithLogs();
    const logger = createLogger({ level: 'debug', write: (line) => lines.push(JSON.parse(line)) });
    const broken = createDataProvider({ cache: false });
    broken.getEvents = () => {
      throw new Error('boom');
    };
    const spy = vi.spyOn(appLogger, 'error').mockImplementation(() => {});

    const res = await request(createApp({ provider: broken, logger })).get(
      '/api/zones?metric=passes',
    );

    expect(res.status).toBe(500);
    expect(res.body.error.requestId).toBe(res.headers['x-request-id']);
    expect(lines).toContainEqual(
      expect.objectContaining({ level: 'error', msg: 'request failed', status: 500 }),
    );
    spy.mockRestore();
  });
});

describe('POST /api/client-errors (FSB-20)', () => {
  const report = {
    message: 'TypeError: zones is undefined',
    source: 'boundary',
    stack: 'TypeError: zones is undefined\n    at Pitch',
    url: 'https://football-stats-ghmj.onrender.com/',
    userAgent: 'Mozilla/5.0',
  };

  it('logs a browser error report and answers 204', async () => {
    const spy = vi.spyOn(appLogger, 'error').mockImplementation(() => {});
    const res = await request(createApp({ provider })).post('/api/client-errors').send(report);

    expect(res.status).toBe(204);
    expect(spy).toHaveBeenCalledWith('client error', expect.objectContaining(report));
    spy.mockRestore();
  });

  it('rejects a malformed report with 400 INVALID_REPORT', async () => {
    const res = await request(createApp({ provider }))
      .post('/api/client-errors')
      .send({ message: '', source: 'nowhere' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_REPORT');
  });

  it('rejects a body over 10 KB with 413 PAYLOAD_TOO_LARGE', async () => {
    const res = await request(createApp({ provider }))
      .post('/api/client-errors')
      .send({ ...report, stack: 'x'.repeat(20_000) });

    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });
});
