import { HEAT_RGB, MAX_ALPHA, MIN_ALPHA } from '../utils/heatmap.js';
import { formatNumber } from '../utils/format.js';

/** Explains the zone shading: from a little activity to the busiest zone's total. */
export default function HeatmapLegend({ maxTotal, label }) {
  return (
    <div className="legend" aria-label={`Heatmap legend: shading shows ${label} per zone`}>
      <span className="legend__label">{label} per zone</span>
      <span className="legend__scale">
        <span>Fewer</span>
        <span
          className="legend__bar"
          style={{
            background: `linear-gradient(90deg, rgba(${HEAT_RGB}, ${MIN_ALPHA}), rgba(${HEAT_RGB}, ${MAX_ALPHA}))`,
          }}
          aria-hidden="true"
        />
        <span>{formatNumber(maxTotal)} (busiest)</span>
      </span>
    </div>
  );
}
