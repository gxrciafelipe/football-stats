import { randomUUID } from 'node:crypto';

/** A caller-supplied request id is reused only if it looks safe to log and echo back. */
const SAFE_ID = /^[A-Za-z0-9-]{8,64}$/;

/**
 * Gives every request an id and logs one line when it finishes.
 *
 * - The id comes from an incoming X-Request-Id header (so a proxy's id is kept) or is
 *   generated, and is sent back in the X-Request-Id response header. Error responses for
 *   500s also include it, so a user can quote it and the matching log line is easy to find.
 * - The log line has method, path, status and duration. 5xx log as errors, 4xx as
 *   warnings; health checks log at debug level so Render's frequent pings do not flood logs.
 *
 * @param {ReturnType<import('../logger.js').createLogger>} logger
 */
export function requestContext(logger) {
  return (req, res, next) => {
    const incoming = req.get('X-Request-Id');
    req.id = incoming && SAFE_ID.test(incoming) ? incoming : randomUUID();
    res.set('X-Request-Id', req.id);

    const started = process.hrtime.bigint();
    // Read now: routers rewrite req.url/req.path while the request is being handled
    const isHealthCheck = req.originalUrl.split('?')[0] === '/api/health';
    res.on('finish', () => {
      const durationMs = Number((process.hrtime.bigint() - started) / 1000n) / 1000;
      const fields = {
        requestId: req.id,
        method: req.method,
        path: req.originalUrl,
        status: res.statusCode,
        durationMs,
      };
      if (res.statusCode >= 500) logger.error('request failed', fields);
      else if (res.statusCode >= 400) logger.warn('request rejected', fields);
      else if (isHealthCheck) logger.debug('health check', fields);
      else logger.info('request', fields);
    });
    next();
  };
}
