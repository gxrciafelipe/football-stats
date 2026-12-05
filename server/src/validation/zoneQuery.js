import { z } from 'zod';
import { MetricAggregatorFactory } from '../domain/metrics.js';
import { ApiError } from '../middleware/errorHandler.js';
import { POSITIONS } from '../data/seedStore.js';

/** Grid size limits: a 12 × 8 grid is the finest the UI offers. */
export const GRID_LIMITS = { cols: { min: 1, max: 12 }, rows: { min: 1, max: 8 } };

/** Most players a zone's ranking may return. */
export const MAX_LIMIT = 20;

/** A whole number from the query string, within bounds. */
const wholeNumber = (field, min, max) =>
  z.coerce
    .number({ error: `${field} must be a number` })
    .int(`${field} must be a whole number`)
    .min(min, `${field} must be at least ${min}`)
    .max(max, `${field} must be at most ${max}`);

/** Throws the 400 INVALID_QUERY error, with one entry per failing field. */
function invalidQuery(message, issues) {
  const details = issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message }));
  throw new ApiError(400, 'INVALID_QUERY', message, details);
}

/**
 * Validates the query string shared by GET /api/zones and GET /api/zones/:zoneId/players
 * and returns typed values. Throws ApiError(400) with a specific code:
 *  - INVALID_METRIC: metric missing or unknown
 *  - INVALID_FILTER: team or position does not exist
 *  - INVALID_QUERY:  grid size or rounds out of range, or fromRound after toRound
 *
 * @param {object} query req.query
 * @param {{ teamIds: string[], rounds: { min: number, max: number } }} context valid values
 *   from the data provider, so validation follows the data instead of hard-coded lists
 */
export function parseZoneQuery(query, { teamIds, rounds }) {
  const { metric } = query;
  if (typeof metric !== 'string' || !MetricAggregatorFactory.has(metric)) {
    const allowed = MetricAggregatorFactory.ids().join(', ');
    const message = metric
      ? `Unknown metric "${metric}". Use one of: ${allowed}.`
      : `The "metric" query parameter is required. Use one of: ${allowed}.`;
    throw new ApiError(400, 'INVALID_METRIC', message);
  }

  // An empty value (e.g. ?team=) means "no filter", so the UI can send every field every time
  const present = (name) => (query[name] === '' ? undefined : query[name]);

  if (present('team') !== undefined && !teamIds.includes(query.team)) {
    throw new ApiError(400, 'INVALID_FILTER', `Unknown team "${query.team}".`);
  }
  if (present('position') !== undefined && !POSITIONS.includes(query.position)) {
    throw new ApiError(
      400,
      'INVALID_FILTER',
      `Unknown position "${query.position}". Use one of: ${POSITIONS.join(', ')}.`,
    );
  }

  const schema = z.object({
    cols: wholeNumber('cols', GRID_LIMITS.cols.min, GRID_LIMITS.cols.max).default(6),
    rows: wholeNumber('rows', GRID_LIMITS.rows.min, GRID_LIMITS.rows.max).default(4),
    fromRound: wholeNumber('fromRound', rounds.min, rounds.max).optional(),
    toRound: wholeNumber('toRound', rounds.min, rounds.max).optional(),
  });
  const result = schema.safeParse({
    cols: present('cols'),
    rows: present('rows'),
    fromRound: present('fromRound'),
    toRound: present('toRound'),
  });
  if (!result.success) invalidQuery('Invalid grid size or round range.', result.error.issues);

  const { cols, rows, fromRound, toRound } = result.data;
  if (fromRound !== undefined && toRound !== undefined && fromRound > toRound) {
    invalidQuery('Invalid round range.', [
      { path: ['fromRound'], message: 'fromRound must not be after toRound' },
    ]);
  }

  return {
    metric,
    cols,
    rows,
    filters: {
      teamId: present('team'),
      position: present('position'),
      fromRound,
      toRound,
    },
  };
}

/**
 * Validates the :zoneId path parameter and ?limit= of GET /api/zones/:zoneId/players.
 * A zone outside the grid is a 404 (it does not exist), not a 400.
 */
export function parseZonePlayersQuery(params, query, grid) {
  const result = z
    .object({
      zoneId: wholeNumber('zoneId', 0, Number.MAX_SAFE_INTEGER),
      limit: wholeNumber('limit', 1, MAX_LIMIT).default(5),
    })
    .safeParse({ zoneId: params.zoneId, limit: query.limit === '' ? undefined : query.limit });
  if (!result.success) invalidQuery('Invalid zone or limit.', result.error.issues);

  const { zoneId, limit } = result.data;
  const zoneCount = grid.cols * grid.rows;
  if (zoneId >= zoneCount) {
    throw new ApiError(
      404,
      'ZONE_NOT_FOUND',
      `Zone ${zoneId} does not exist in a ${grid.cols} × ${grid.rows} grid (zones 0-${zoneCount - 1}).`,
    );
  }
  return { zoneId, limit };
}
