import { DataProvider, matchesFilters } from './DataProvider.js';
import { loadSeedStore } from '../data/seedStore.js';

/**
 * Concrete strategy: serves the generated demo dataset from server/data/seed,
 * loaded and validated once at start-up and kept in memory.
 */
export class SeedDataProvider extends DataProvider {
  /** @param {{ store?: object, dir?: string }} [options] an already loaded store, or a folder to load */
  constructor({ store, dir } = {}) {
    super();
    this.store = store ?? loadSeedStore({ dir });
    const rounds = this.store.matches.map((match) => match.round);
    this.roundRange = { min: Math.min(...rounds), max: Math.max(...rounds) };
  }

  describe() {
    return { source: this.store.source, demo: this.store.demo };
  }

  getTeams() {
    return this.store.teams;
  }

  getTeam(id) {
    return this.store.getTeam(id);
  }

  getPlayer(id) {
    return this.store.getPlayer(id);
  }

  getRoundRange() {
    return this.roundRange;
  }

  getEvents(filters = {}) {
    const noFilters = Object.values(filters).every((value) => value === undefined);
    if (noFilters) return this.store.events;
    return this.store.events.filter((event) =>
      matchesFilters(event, this.store.getPlayer(event.playerId), filters),
    );
  }
}
