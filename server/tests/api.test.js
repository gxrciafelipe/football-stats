import request from 'supertest';
import { createApp } from '../src/app.js';
import { createDataProvider } from '../src/providers/index.js';

// Load the real seed data once; each test gets a fresh app around it
const provider = createDataProvider();
const api = () => request(createApp({ provider }));

describe('GET /api/zones', () => {
  it('returns the leader of all 24 zones of the default 6 × 4 grid', async () => {
    const res = await api().get('/api/zones?metric=passes');

    expect(res.status).toBe(200);
    expect(res.body.grid).toEqual({ cols: 6, rows: 4 });
    expect(res.body.zones).toHaveLength(24);
    expect(res.body).toMatchObject({ source: 'seed', demo: true, metric: { id: 'passes' } });

    const zone = res.body.zones.find((z) => z.leader);
    expect(zone.leader).toEqual({
      playerId: expect.any(String),
      name: expect.any(String),
      position: expect.stringMatching(/^(GK|DEF|MID|FWD)$/),
      count: expect.any(Number),
      team: expect.objectContaining({ id: expect.any(String), code: expect.any(String) }),
    });
    expect(zone.total).toBeGreaterThanOrEqual(zone.leader.count);
  });

  it('puts most shots in the attacking third', async () => {
    const { body } = await api().get('/api/zones?metric=shots');
    const shotsIn = (cols) =>
      body.zones.filter((z) => cols.includes(z.col)).reduce((n, z) => n + z.total, 0);

    expect(shotsIn([4, 5])).toBeGreaterThan(shotsIn([0, 1, 2, 3]));
  });

  it('accepts a custom grid size', async () => {
    const res = await api().get('/api/zones?metric=shots&cols=3&rows=2');

    expect(res.status).toBe(200);
    expect(res.body.zones).toHaveLength(6);
  });

  it('rejects an unknown metric with 400 INVALID_METRIC', async () => {
    const res = await api().get('/api/zones?metric=dribbles');

    expect(res.status).toBe(400);
    expect(res.body.error).toEqual({
      code: 'INVALID_METRIC',
      message: 'Unknown metric "dribbles". Use one of: passes, shots, tackles, touches.',
    });
  });

  it('rejects a missing metric', async () => {
    const res = await api().get('/api/zones');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_METRIC');
    expect(res.body.error.message).toMatch(/required/);
  });

  it.each([
    ['cols=abc', 'cols'],
    ['cols=0', 'cols'],
    ['rows=20', 'rows'],
    ['cols=2.5', 'cols'],
  ])('rejects an invalid grid size (%s)', async (param, field) => {
    const res = await api().get(`/api/zones?metric=passes&${param}`);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_QUERY');
    expect(res.body.error.details[0].field).toBe(field);
  });
});

describe('GET /api/zones with filters', () => {
  const totalOf = (body) => body.zones.reduce((sum, zone) => sum + zone.total, 0);

  it.each(['tackles', 'touches'])('supports the %s metric', async (metric) => {
    const res = await api().get(`/api/zones?metric=${metric}`);

    expect(res.status).toBe(200);
    expect(res.body.metric.id).toBe(metric);
    expect(totalOf(res.body)).toBeGreaterThan(0);
  });

  it('counts more touches than completed passes (touches include every action)', async () => {
    const passes = await api().get('/api/zones?metric=passes');
    const touches = await api().get('/api/zones?metric=touches');
    expect(totalOf(touches.body)).toBeGreaterThan(totalOf(passes.body));
  });

  it('filters by team: every leader plays for that club', async () => {
    const res = await api().get('/api/zones?metric=passes&team=flamengo');

    expect(res.status).toBe(200);
    expect(res.body.filters.teamId).toBe('flamengo');
    const leaders = res.body.zones.filter((zone) => zone.leader).map((zone) => zone.leader);
    expect(leaders.length).toBeGreaterThan(0);
    expect(leaders.every((leader) => leader.team.id === 'flamengo')).toBe(true);
  });

  it('filters by position and combines it with the team filter', async () => {
    const res = await api().get('/api/zones?metric=touches&team=palmeiras&position=DEF');

    const leaders = res.body.zones.filter((zone) => zone.leader).map((zone) => zone.leader);
    expect(leaders.every((l) => l.position === 'DEF' && l.team.id === 'palmeiras')).toBe(true);
  });

  it('filters by round range: fewer rounds, fewer actions', async () => {
    const all = await api().get('/api/zones?metric=passes');
    const early = await api().get('/api/zones?metric=passes&fromRound=1&toRound=2');
    const late = await api().get('/api/zones?metric=passes&fromRound=3&toRound=5');

    expect(early.status).toBe(200);
    expect(totalOf(early.body) + totalOf(late.body)).toBe(totalOf(all.body));
    expect(totalOf(early.body)).toBeLessThan(totalOf(all.body));
  });

  it('treats empty filter values as "no filter"', async () => {
    const res = await api().get('/api/zones?metric=passes&team=&position=&fromRound=&toRound=');
    expect(res.status).toBe(200);
  });

  it('rejects an unknown team with 400 INVALID_FILTER', async () => {
    const res = await api().get('/api/zones?metric=passes&team=real-madrid');

    expect(res.status).toBe(400);
    expect(res.body.error).toEqual({
      code: 'INVALID_FILTER',
      message: 'Unknown team "real-madrid".',
    });
  });

  it('rejects an unknown position with 400 INVALID_FILTER', async () => {
    const res = await api().get('/api/zones?metric=passes&position=WINGER');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_FILTER');
  });

  it.each([
    ['fromRound=0', 'fromRound'],
    ['toRound=6', 'toRound'],
    ['fromRound=two', 'fromRound'],
    ['fromRound=4&toRound=2', 'fromRound'],
  ])('rejects an invalid round range (%s)', async (param, field) => {
    const res = await api().get(`/api/zones?metric=passes&${param}`);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_QUERY');
    expect(res.body.error.details[0].field).toBe(field);
  });
});

describe('GET /api/zones/:zoneId/players', () => {
  it('returns the top 5 players of a zone, best first', async () => {
    const res = await api().get('/api/zones/9/players?metric=passes');

    expect(res.status).toBe(200);
    expect(res.body.zone).toMatchObject({ zoneId: 9, col: 3, row: 1 });
    expect(res.body.players).toHaveLength(5);
    expect(res.body.players.map((p) => p.rank)).toEqual([1, 2, 3, 4, 5]);
    const counts = res.body.players.map((p) => p.count);
    expect(counts).toEqual([...counts].sort((a, b) => b - a));
    expect(res.body.players[0].share).toBeGreaterThan(0);
  });

  it('agrees with the zone leader from GET /api/zones', async () => {
    const zones = await api().get('/api/zones?metric=shots&cols=12&rows=8');
    const top = await api().get('/api/zones/58/players?metric=shots&cols=12&rows=8&limit=1');

    expect(top.body.players[0].playerId).toBe(zones.body.zones[58].leader.playerId);
    expect(top.body.zone.total).toBe(zones.body.zones[58].total);
  });

  it('applies the same filters as the pitch', async () => {
    const res = await api().get('/api/zones/9/players?metric=passes&team=santos&limit=10');
    expect(res.body.players.every((p) => p.team.id === 'santos')).toBe(true);
  });

  it('answers 404 ZONE_NOT_FOUND for a zone outside the grid', async () => {
    const res = await api().get('/api/zones/24/players?metric=passes');

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('ZONE_NOT_FOUND');
  });

  it.each([
    ['/api/zones/abc/players?metric=passes', 'zoneId'],
    ['/api/zones/-1/players?metric=passes', 'zoneId'],
    ['/api/zones/0/players?metric=passes&limit=50', 'limit'],
  ])('rejects %s with 400 INVALID_QUERY', async (url, field) => {
    const res = await api().get(url);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_QUERY');
    expect(res.body.error.details[0].field).toBe(field);
  });

  it('still requires a valid metric', async () => {
    const res = await api().get('/api/zones/0/players');
    expect(res.body.error.code).toBe('INVALID_METRIC');
  });
});

describe('reference data endpoints', () => {
  it('GET /api/metrics lists all four metrics', async () => {
    const res = await api().get('/api/metrics');

    expect(res.status).toBe(200);
    expect(res.body.metrics.map((m) => m.id)).toEqual(['passes', 'shots', 'tackles', 'touches']);
  });

  it('GET /api/filters lists clubs A-Z, positions and the round range', async () => {
    const res = await api().get('/api/filters');

    expect(res.status).toBe(200);
    expect(res.body.teams).toHaveLength(20);
    expect(res.body.teams[0]).toEqual({
      id: 'athletico-pr',
      name: 'Athletico Paranaense',
      shortName: 'Athletico-PR',
      code: 'CAP',
    });
    expect(res.body.positions).toEqual(['GK', 'DEF', 'MID', 'FWD']);
    expect(res.body.rounds).toEqual({ min: 1, max: 5 });
  });

  it('GET /api/teams lists the 20 clubs', async () => {
    const res = await api().get('/api/teams');

    expect(res.status).toBe(200);
    expect(res.body.teams).toHaveLength(20);
    expect(res.body.teams[0]).toHaveProperty('primary');
  });
});

describe('rate limiting', () => {
  it('answers with 429 and the JSON error shape after 100 requests a minute', async () => {
    const app = createApp({ provider });
    for (let i = 0; i < 100; i += 1) await request(app).get('/api/health');
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
  });
});
