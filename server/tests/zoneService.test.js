import { createZoneService } from '../src/services/zoneService.js';
import { SeedDataProvider } from '../src/providers/index.js';

/**
 * A tiny hand-made dataset behind the real SeedDataProvider,
 * so expected leaders can be worked out by hand.
 */
function createFakeStore(events) {
  const teams = [
    {
      id: 'red',
      name: 'Red FC',
      shortName: 'Red',
      code: 'RED',
      primary: '#ff0000',
      secondary: '#ffffff',
    },
    {
      id: 'blue',
      name: 'Blue FC',
      shortName: 'Blue',
      code: 'BLU',
      primary: '#0000ff',
      secondary: '#ffffff',
    },
  ];
  const players = [
    { id: 'p1', name: 'Bruno Lima', teamId: 'red', position: 'MID' },
    { id: 'p2', name: 'Alan Costa', teamId: 'blue', position: 'FWD' },
    { id: 'p3', name: 'Caio Dias', teamId: 'blue', position: 'DEF' },
  ];
  const getPlayer = (id) => players.find((player) => player.id === id);
  const store = {
    source: 'seed',
    demo: true,
    teams,
    players,
    matches: [{ round: 1 }, { round: 2 }],
    // Fill in each event's team from its player, as the real loader does
    events: events.map((e) => ({ round: 1, ...e, teamId: getPlayer(e.playerId).teamId })),
    getTeam: (id) => teams.find((team) => team.id === id),
    getPlayer,
  };
  return new SeedDataProvider({ store });
}

const event = (playerId, type, x, y, success = 1, round = 1) => ({
  playerId,
  type,
  x,
  y,
  success,
  round,
});

describe('zoneService.getZoneLeaders', () => {
  it('finds the player with the most counted events in each zone', () => {
    const store = createFakeStore([
      event('p1', 'pass', 10, 10),
      event('p1', 'pass', 20, 20),
      event('p2', 'pass', 30, 30),
      event('p3', 'pass', 80, 80),
    ]);
    const result = createZoneService(store).getZoneLeaders({ metric: 'passes', cols: 2, rows: 2 });

    expect(result.grid).toEqual({ cols: 2, rows: 2 });
    expect(result.zones).toHaveLength(4);
    expect(result.zones[0]).toMatchObject({
      zoneId: 0,
      total: 3,
      leader: { name: 'Bruno Lima', count: 2 },
    });
    expect(result.zones[0].leader.team).toEqual(store.getTeams()[0]);
    expect(result.zones[3].leader).toMatchObject({ playerId: 'p3', count: 1 });
  });

  it('returns null leaders and zero totals for empty zones', () => {
    const store = createFakeStore([event('p1', 'pass', 10, 10)]);
    const { zones } = createZoneService(store).getZoneLeaders({
      metric: 'passes',
      cols: 2,
      rows: 2,
    });

    expect(zones[1]).toEqual({ zoneId: 1, col: 1, row: 0, total: 0, leader: null });
  });

  it('applies the metric rule: failed passes do not count, all shots do', () => {
    const store = createFakeStore([event('p1', 'pass', 10, 10, 0), event('p2', 'shot', 10, 10, 0)]);
    const service = createZoneService(store);

    expect(
      service.getZoneLeaders({ metric: 'passes', cols: 1, rows: 1 }).zones[0].leader,
    ).toBeNull();
    expect(service.getZoneLeaders({ metric: 'shots', cols: 1, rows: 1 }).zones[0].leader.name).toBe(
      'Alan Costa',
    );
  });

  it('breaks ties alphabetically so results are stable', () => {
    const store = createFakeStore([event('p3', 'pass', 10, 10), event('p2', 'pass', 10, 10)]);
    const { zones } = createZoneService(store).getZoneLeaders({
      metric: 'passes',
      cols: 1,
      rows: 1,
    });

    expect(zones[0].leader.name).toBe('Alan Costa');
  });

  it('reports the metric and the data source', () => {
    const store = createFakeStore([]);
    const result = createZoneService(store).getZoneLeaders({ metric: 'shots', cols: 1, rows: 1 });

    expect(result.metric).toEqual({ id: 'shots', label: 'Shots', unit: 'shots' });
    expect(result).toMatchObject({ source: 'seed', demo: true });
  });

  it('applies team, position and round filters', () => {
    const store = createFakeStore([
      event('p1', 'pass', 10, 10, 1, 1),
      event('p2', 'pass', 10, 10, 1, 1),
      event('p2', 'pass', 10, 10, 1, 2),
      event('p3', 'pass', 10, 10, 1, 2),
      event('p3', 'pass', 10, 10, 1, 2),
    ]);
    const service = createZoneService(store);
    const leaderWith = (filters) =>
      service.getZoneLeaders({ metric: 'passes', cols: 1, rows: 1, filters }).zones[0];

    expect(leaderWith({}).leader.name).toBe('Alan Costa'); // 2 passes, wins the tie on name
    expect(leaderWith({ teamId: 'red' })).toMatchObject({ total: 1, leader: { playerId: 'p1' } });
    expect(leaderWith({ position: 'DEF' }).leader.playerId).toBe('p3');
    expect(leaderWith({ fromRound: 1, toRound: 1 })).toMatchObject({ total: 2 });
    expect(leaderWith({ teamId: 'blue', fromRound: 2 })).toMatchObject({
      total: 3,
      leader: { playerId: 'p3', count: 2 },
    });
    expect(leaderWith({ teamId: 'red', fromRound: 2 })).toMatchObject({ total: 0, leader: null });
  });

  it('echoes the filters it applied', () => {
    const store = createFakeStore([]);
    const result = createZoneService(store).getZoneLeaders({
      metric: 'passes',
      cols: 1,
      rows: 1,
      filters: { teamId: 'red', position: undefined },
    });
    expect(result.filters).toEqual({ teamId: 'red', position: undefined });
  });
});

describe('zoneService.getZonePlayers', () => {
  const store = createFakeStore([
    event('p1', 'pass', 10, 10),
    event('p1', 'pass', 10, 10),
    event('p1', 'pass', 10, 10),
    event('p2', 'pass', 10, 10),
    event('p3', 'pass', 10, 10),
    event('p3', 'pass', 90, 90),
  ]);
  const service = createZoneService(store);

  it('ranks the players of one zone with their share of the zone total', () => {
    const result = service.getZonePlayers({ metric: 'passes', cols: 2, rows: 2, zoneId: 0 });

    expect(result.zone).toEqual({ zoneId: 0, col: 0, row: 0, total: 5 });
    expect(result.players.map((p) => [p.rank, p.name, p.count, p.share])).toEqual([
      [1, 'Bruno Lima', 3, 60],
      [2, 'Alan Costa', 1, 20],
      [3, 'Caio Dias', 1, 20],
    ]);
    expect(result.players[0].team.code).toBe('RED');
  });

  it('returns at most `limit` players', () => {
    const result = service.getZonePlayers({
      metric: 'passes',
      cols: 2,
      rows: 2,
      zoneId: 0,
      limit: 2,
    });
    expect(result.players).toHaveLength(2);
  });

  it('returns an empty ranking for a zone with no data', () => {
    const result = service.getZonePlayers({ metric: 'passes', cols: 2, rows: 2, zoneId: 1 });
    expect(result.zone.total).toBe(0);
    expect(result.players).toEqual([]);
  });
});
