import {
  MetricAggregator,
  MetricAggregatorFactory,
  PassAggregator,
  ShotAggregator,
  TackleAggregator,
  TouchAggregator,
} from '../src/domain/metrics.js';

describe('MetricAggregatorFactory', () => {
  it('creates the right aggregator for each metric id', () => {
    expect(MetricAggregatorFactory.create('passes')).toBeInstanceOf(PassAggregator);
    expect(MetricAggregatorFactory.create('shots')).toBeInstanceOf(ShotAggregator);
    expect(MetricAggregatorFactory.create('tackles')).toBeInstanceOf(TackleAggregator);
    expect(MetricAggregatorFactory.create('touches')).toBeInstanceOf(TouchAggregator);
  });

  it('throws for an unknown metric', () => {
    expect(() => MetricAggregatorFactory.create('dribbles')).toThrow('Unknown metric "dribbles"');
    expect(MetricAggregatorFactory.has('dribbles')).toBe(false);
  });

  it('lists the available metrics for the client', () => {
    expect(MetricAggregatorFactory.list()).toEqual([
      { id: 'passes', label: 'Completed passes', unit: 'passes' },
      { id: 'shots', label: 'Shots', unit: 'shots' },
      { id: 'tackles', label: 'Tackles won', unit: 'tackles' },
      { id: 'touches', label: 'Touches', unit: 'touches' },
    ]);
  });
});

describe('aggregators', () => {
  const pass = (success) => ({ type: 'pass', success });
  const shot = (success) => ({ type: 'shot', success });

  it('counts only completed passes', () => {
    const passes = new PassAggregator();
    expect(passes.counts(pass(1))).toBe(true);
    expect(passes.counts(pass(0))).toBe(false);
    expect(passes.counts(shot(1))).toBe(false);
  });

  it('counts every shot attempt', () => {
    const shots = new ShotAggregator();
    expect(shots.counts(shot(0))).toBe(true);
    expect(shots.counts(shot(1))).toBe(true);
    expect(shots.counts(pass(1))).toBe(false);
  });

  it('counts only tackles that won the ball', () => {
    const tackles = new TackleAggregator();
    expect(tackles.counts({ type: 'tackle', success: 1 })).toBe(true);
    expect(tackles.counts({ type: 'tackle', success: 0 })).toBe(false);
    expect(tackles.counts(pass(1))).toBe(false);
  });

  it('counts every on-ball action as a touch', () => {
    const touches = new TouchAggregator();
    for (const type of ['pass', 'shot', 'tackle', 'touch']) {
      expect(touches.counts({ type, success: 0 })).toBe(true);
    }
  });

  it('forces subclasses to implement counts()', () => {
    class Incomplete extends MetricAggregator {}
    expect(() => new Incomplete({ id: 'x' }).counts({})).toThrow(/must implement counts/);
  });
});
