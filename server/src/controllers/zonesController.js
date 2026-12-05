import { parseZonePlayersQuery, parseZoneQuery } from '../validation/zoneQuery.js';

/**
 * HTTP layer for zones: validates the request, calls the service, sends JSON.
 * Errors thrown here (including validation errors) reach the error handler,
 * because Express 5 forwards exceptions from route handlers automatically.
 */
export function createZonesController(zoneService, provider) {
  // Valid filter values come from the data itself, so a new season or club needs no code change
  const validationContext = () => ({
    teamIds: provider.getTeams().map((team) => team.id),
    rounds: provider.getRoundRange(),
  });

  return {
    /** GET /api/zones?metric=passes&cols=6&rows=4&team=&position=&fromRound=&toRound= */
    getZones(req, res) {
      const query = parseZoneQuery(req.query, validationContext());
      res.json(zoneService.getZoneLeaders(query));
    },

    /** GET /api/zones/:zoneId/players?metric=passes&limit=5 (+ the same grid and filters) */
    getZonePlayers(req, res) {
      const query = parseZoneQuery(req.query, validationContext());
      const { zoneId, limit } = parseZonePlayersQuery(req.params, req.query, query);
      res.json(zoneService.getZonePlayers({ ...query, zoneId, limit }));
    },
  };
}
