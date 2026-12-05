import { MetricAggregatorFactory } from '../domain/metrics.js';
import { POSITIONS } from '../data/seedStore.js';

/** Reference data the client needs to build its controls. */
export function createMetaController(provider) {
  return {
    /** GET /api/metrics: metrics the selector can offer */
    getMetrics(_req, res) {
      res.json({ metrics: MetricAggregatorFactory.list() });
    },

    /** GET /api/teams: the 20 clubs with badge colours */
    getTeams(_req, res) {
      res.json({ teams: provider.getTeams() });
    },

    /** GET /api/filters: everything the filter bar offers, in one request */
    getFilters(_req, res) {
      const teams = provider
        .getTeams()
        .map(({ id, name, shortName, code }) => ({ id, name, shortName, code }))
        .sort((a, b) => a.name.localeCompare(b.name));
      res.json({ teams, positions: POSITIONS, rounds: provider.getRoundRange() });
    },
  };
}
