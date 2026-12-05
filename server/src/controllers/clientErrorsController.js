import { z } from 'zod';
import { ApiError } from '../middleware/errorHandler.js';
import { logger } from '../logger.js';

/**
 * Error reports sent by the browser (see client/src/utils/reportError.js). Every field is
 * capped so a buggy or hostile client cannot fill the logs; the global rate limit
 * (100 requests a minute per IP) applies too.
 */
const reportSchema = z.object({
  message: z.string().min(1).max(500),
  source: z.enum(['boundary', 'window', 'promise']),
  stack: z.string().max(4000).optional(),
  url: z.string().max(500).optional(),
  userAgent: z.string().max(300).optional(),
});

/**
 * POST /api/client-errors: logs a browser error next to the server's own logs, so a
 * crash in a visitor's browser shows up in Render's log viewer (error tracking without a
 * third-party service). Answers 204 No Content.
 */
export function reportClientError(req, res) {
  const result = reportSchema.safeParse(req.body);
  if (!result.success) {
    throw new ApiError(400, 'INVALID_REPORT', 'Invalid error report.');
  }
  logger.error('client error', { requestId: req.id, ...result.data });
  res.status(204).end();
}
