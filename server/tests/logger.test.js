import { createLogger } from '../src/logger.js';

function capture(level) {
  const lines = [];
  const logger = createLogger({
    level,
    write: (line, lineLevel) => lines.push({ lineLevel, ...JSON.parse(line) }),
    now: () => new Date('2026-12-04T12:00:00Z'),
  });
  return { logger, lines };
}

describe('createLogger', () => {
  it('writes one JSON object per line with time, level, message and fields', () => {
    const { logger, lines } = capture('info');
    logger.info('request', { status: 200 });

    expect(lines).toEqual([
      {
        lineLevel: 'info',
        time: '2026-12-04T12:00:00.000Z',
        level: 'info',
        msg: 'request',
        status: 200,
      },
    ]);
  });

  it('drops messages below the configured level', () => {
    const { logger, lines } = capture('warn');
    logger.debug('a');
    logger.info('b');
    logger.warn('c');
    logger.error('d');
    expect(lines.map((line) => line.msg)).toEqual(['c', 'd']);
  });

  it('writes nothing at level "silent"', () => {
    const { logger, lines } = capture('silent');
    logger.error('boom');
    expect(lines).toEqual([]);
  });

  it('keeps the message and stack of Error objects', () => {
    const { logger, lines } = capture('debug');
    logger.error('failed', { err: new TypeError('bad input') });

    expect(lines[0].err).toMatchObject({ name: 'TypeError', message: 'bad input' });
    expect(lines[0].err.stack).toContain('TypeError: bad input');
  });

  it('falls back to "info" for an unknown level', () => {
    const { logger, lines } = capture('loud');
    logger.debug('hidden');
    logger.info('shown');
    expect(lines.map((line) => line.msg)).toEqual(['shown']);
  });
});
