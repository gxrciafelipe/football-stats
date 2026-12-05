import { gridZones, zoneOf } from '../domain/zones.js';
import { MetricAggregatorFactory } from '../domain/metrics.js';

/**
 * Business logic for zones. Knows nothing about HTTP or about where data comes from:
 * it takes plain arguments, asks a DataProvider for events and returns plain objects,
 * so it can be unit-tested with a tiny fake provider.
 *
 * @param {import('../providers/DataProvider.js').DataProvider} provider
 */
export function createZoneService(provider) {
  /** Team fields the client needs to draw a badge. */
  function teamSummary(teamId) {
    const { id, name, shortName, code, primary, secondary } = provider.getTeam(teamId);
    return { id, name, shortName, code, primary, secondary };
  }

  /** Player fields shown in a zone, plus how many counted events they have there. */
  function playerSummary(playerId, count) {
    const player = provider.getPlayer(playerId);
    return {
      playerId,
      name: player.name,
      position: player.position,
      count,
      team: teamSummary(player.teamId),
    };
  }

  /**
   * One pass over the (filtered) events: for every zone, how many counted events each
   * player has. countsByZone[zoneId] is a Map of playerId -> count.
   */
  function countByZone({ metric, cols, rows, filters }) {
    const aggregator = MetricAggregatorFactory.create(metric);
    const countsByZone = Array.from({ length: cols * rows }, () => new Map());

    for (const event of provider.getEvents(filters)) {
      if (!aggregator.counts(event)) continue;
      const { zoneId } = zoneOf(event.x, event.y, cols, rows);
      const counts = countsByZone[zoneId];
      counts.set(event.playerId, (counts.get(event.playerId) ?? 0) + 1);
    }
    return { aggregator, countsByZone };
  }

  /**
   * Players of one zone, best first. Ties go to the player whose name comes first
   * alphabetically, so the order is stable between requests.
   */
  function rank(counts) {
    return [...counts]
      .map(([playerId, count]) => ({ playerId, count, name: provider.getPlayer(playerId).name }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }

  /** Fields every zones response shares. */
  function envelope(aggregator, { cols, rows, filters }) {
    return {
      metric: aggregator.describe(),
      grid: { cols, rows },
      filters: { ...filters },
      ...provider.describe(),
    };
  }

  /** For each zone of a cols × rows grid: the leading player and the zone's total. */
  function getZoneLeaders({ metric, cols, rows, filters = {} }) {
    const { aggregator, countsByZone } = countByZone({ metric, cols, rows, filters });

    const zones = gridZones(cols, rows).map((zone) => {
      const counts = countsByZone[zone.zoneId];
      const total = [...counts.values()].reduce((sum, count) => sum + count, 0);
      const [best] = rank(counts);
      return { ...zone, total, leader: best ? playerSummary(best.playerId, best.count) : null };
    });

    return { ...envelope(aggregator, { cols, rows, filters }), zones };
  }

  /**
   * The top `limit` players of one zone, with each player's share of the zone total.
   * The caller has already checked that zoneId exists in the grid.
   */
  function getZonePlayers({ metric, cols, rows, zoneId, limit = 5, filters = {} }) {
    const { aggregator, countsByZone } = countByZone({ metric, cols, rows, filters });
    const counts = countsByZone[zoneId];
    const total = [...counts.values()].reduce((sum, count) => sum + count, 0);
    const zone = gridZones(cols, rows)[zoneId];

    const players = rank(counts)
      .slice(0, limit)
      .map(({ playerId, count }, index) => ({
        rank: index + 1,
        ...playerSummary(playerId, count),
        share: total === 0 ? 0 : Math.round((count / total) * 1000) / 10,
      }));

    return { ...envelope(aggregator, { cols, rows, filters }), zone: { ...zone, total }, players };
  }

  return { getZoneLeaders, getZonePlayers };
}
