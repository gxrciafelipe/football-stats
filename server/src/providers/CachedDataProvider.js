import { DataProvider } from './DataProvider.js';

/**
 * Caching wrapper around any DataProvider (Decorator pattern).
 *
 * It has the same interface as the provider it wraps, so services cannot tell the
 * difference, and it remembers the result of getEvents() for each set of filters.
 * Caching is added without changing any provider's code; with a paid, rate-limited API
 * provider later, the same decorator saves calls.
 *
 * The cache keeps the most recently used `maxEntries` filter combinations (LRU).
 */
export class CachedDataProvider extends DataProvider {
  /** @param {DataProvider} inner @param {{ maxEntries?: number }} [options] */
  constructor(inner, { maxEntries = 100 } = {}) {
    super();
    this.inner = inner;
    this.maxEntries = maxEntries;
    this.cache = new Map();
    this.stats = { hits: 0, misses: 0 };
  }

  describe() {
    return this.inner.describe();
  }

  getTeams() {
    return this.inner.getTeams();
  }

  getTeam(id) {
    return this.inner.getTeam(id);
  }

  getPlayer(id) {
    return this.inner.getPlayer(id);
  }

  getRoundRange() {
    return this.inner.getRoundRange();
  }

  getEvents(filters = {}) {
    const key = CachedDataProvider.keyFor(filters);
    if (this.cache.has(key)) {
      this.stats.hits += 1;
      // Re-insert so this entry becomes the most recently used one
      const events = this.cache.get(key);
      this.cache.delete(key);
      this.cache.set(key, events);
      return events;
    }

    this.stats.misses += 1;
    const events = this.inner.getEvents(filters);
    this.cache.set(key, events);
    if (this.cache.size > this.maxEntries) {
      // A Map iterates in insertion order, so the first key is the least recently used
      this.cache.delete(this.cache.keys().next().value);
    }
    return events;
  }

  /** Same filters in any order (and without undefined values) give the same key. */
  static keyFor(filters) {
    return JSON.stringify(
      Object.keys(filters)
        .filter((name) => filters[name] !== undefined)
        .sort()
        .map((name) => [name, filters[name]]),
    );
  }
}
