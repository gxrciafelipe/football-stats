import { vi } from 'vitest';
import {
  CachedDataProvider,
  DataProvider,
  SeedDataProvider,
  createDataProvider,
} from '../src/providers/index.js';

describe('createDataProvider (provider selection)', () => {
  it('builds the seed provider wrapped in the cache by default', () => {
    const provider = createDataProvider();
    expect(provider).toBeInstanceOf(CachedDataProvider);
    expect(provider.inner).toBeInstanceOf(SeedDataProvider);
    expect(provider.describe()).toEqual({ source: 'seed', demo: true });
  });

  it('can skip the cache', () => {
    expect(createDataProvider({ cache: false })).toBeInstanceOf(SeedDataProvider);
  });

  it('rejects an unknown provider name, listing the valid ones', () => {
    expect(() => createDataProvider({ name: 'sofascore' })).toThrow(
      'Unknown DATA_PROVIDER "sofascore". Use one of: seed.',
    );
  });
});

describe('DataProvider interface', () => {
  it('makes every method mandatory for a concrete provider', () => {
    class Incomplete extends DataProvider {}
    const provider = new Incomplete();
    for (const method of [
      'describe',
      'getTeams',
      'getTeam',
      'getPlayer',
      'getRoundRange',
      'getEvents',
    ]) {
      expect(() => provider[method]()).toThrow(`Incomplete must implement ${method}`);
    }
  });
});

describe('SeedDataProvider', () => {
  const provider = new SeedDataProvider();
  const all = provider.getEvents();

  it('exposes teams, players and the round range of the seed data', () => {
    expect(provider.getTeams()).toHaveLength(20);
    expect(provider.getTeam('flamengo').code).toBe('FLA');
    expect(provider.getPlayer('flamengo-01').position).toBe('GK');
    expect(provider.getRoundRange()).toEqual({ min: 1, max: 5 });
  });

  it('returns every event when no filter is given', () => {
    expect(all.length).toBeGreaterThan(60000);
    expect(provider.getEvents({ teamId: undefined })).toBe(all);
  });

  it('filters by team, position and rounds', () => {
    const flamengo = provider.getEvents({ teamId: 'flamengo' });
    expect(flamengo.length).toBeGreaterThan(0);
    expect(flamengo.every((event) => event.teamId === 'flamengo')).toBe(true);

    const keepers = provider.getEvents({ position: 'GK' });
    expect(keepers.every((event) => provider.getPlayer(event.playerId).position === 'GK')).toBe(
      true,
    );

    const rounds = provider.getEvents({ fromRound: 2, toRound: 3 });
    expect(rounds.every((event) => event.round >= 2 && event.round <= 3)).toBe(true);
    expect(rounds.length).toBeLessThan(all.length);
  });
});

describe('CachedDataProvider (decorator)', () => {
  function spyProvider() {
    const inner = new SeedDataProvider();
    vi.spyOn(inner, 'getEvents');
    return { inner, cached: new CachedDataProvider(inner, { maxEntries: 2 }) };
  }

  it('answers repeated queries from the cache', () => {
    const { inner, cached } = spyProvider();

    const first = cached.getEvents({ teamId: 'santos' });
    const second = cached.getEvents({ teamId: 'santos' });

    expect(second).toBe(first);
    expect(inner.getEvents).toHaveBeenCalledTimes(1);
    expect(cached.stats).toEqual({ hits: 1, misses: 1 });
  });

  it('treats the same filters in any order, or with undefined values, as one entry', () => {
    expect(CachedDataProvider.keyFor({ teamId: 'a', position: 'GK' })).toBe(
      CachedDataProvider.keyFor({ position: 'GK', teamId: 'a', fromRound: undefined }),
    );
  });

  it('evicts the least recently used entry when full', () => {
    const { inner, cached } = spyProvider();

    cached.getEvents({ teamId: 'santos' });
    cached.getEvents({ teamId: 'bahia' });
    cached.getEvents({ teamId: 'santos' }); // santos is now the most recently used
    cached.getEvents({ teamId: 'remo' }); // evicts bahia
    cached.getEvents({ teamId: 'santos' }); // still cached
    cached.getEvents({ teamId: 'bahia' }); // fetched again

    expect(inner.getEvents).toHaveBeenCalledTimes(4);
    expect(cached.cache.size).toBe(2);
  });

  it('passes every other call straight through', () => {
    const { inner, cached } = spyProvider();
    expect(cached.getTeams()).toBe(inner.getTeams());
    expect(cached.getTeam('bahia')).toBe(inner.getTeam('bahia'));
    expect(cached.getPlayer('bahia-01')).toBe(inner.getPlayer('bahia-01'));
    expect(cached.getRoundRange()).toEqual(inner.getRoundRange());
    expect(cached.describe()).toEqual(inner.describe());
  });
});
