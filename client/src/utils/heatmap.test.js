import { heatColour, heatLevel, MAX_ALPHA, MIN_ALPHA } from './heatmap.js';

describe('heatmap scale', () => {
  it('scales each zone against the busiest one', () => {
    expect(heatLevel(50, 200)).toBe(0.25);
    expect(heatLevel(200, 200)).toBe(1);
    expect(heatLevel(300, 200)).toBe(1);
  });

  it('leaves empty zones and empty grids untinted', () => {
    expect(heatLevel(0, 200)).toBe(0);
    expect(heatLevel(5, 0)).toBe(0);
    expect(heatColour(0, 200)).toBeUndefined();
  });

  it('runs from the faintest to the strongest tint', () => {
    expect(heatColour(200, 200)).toBe(`rgba(255, 112, 67, ${MAX_ALPHA.toFixed(3)})`);
    expect(heatColour(1, 1_000_000)).toBe(`rgba(255, 112, 67, ${MIN_ALPHA.toFixed(3)})`);
  });
});
