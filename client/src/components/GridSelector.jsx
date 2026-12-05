import { GRIDS } from '../utils/grids.js';

/**
 * Segmented control for the zone grid size. The 12 × 8 grid is disabled on narrow
 * screens, where 96 zones would be too small to read or tap (risk R7).
 */
export default function GridSelector({ value, onChange, narrow }) {
  return (
    <fieldset className="metric-selector">
      <legend>Grid</legend>
      <div className="metric-selector__options">
        {GRIDS.map((grid) => {
          const disabled = narrow && grid.wideOnly;
          return (
            <label
              key={grid.id}
              className={`metric-selector__option${grid.id === value ? ' is-active' : ''}${
                disabled ? ' is-disabled' : ''
              }`}
              title={disabled ? 'Needs a wider screen' : undefined}
            >
              <input
                type="radio"
                name="grid"
                value={grid.id}
                checked={grid.id === value}
                disabled={disabled}
                onChange={() => onChange(grid.id)}
              />
              {grid.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
