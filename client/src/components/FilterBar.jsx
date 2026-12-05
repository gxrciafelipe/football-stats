import { hasActiveFilters, useFilters } from '../context/FilterContext.jsx';
import { POSITION_NAMES } from '../utils/format.js';

/**
 * Team, position and round filters. Native <select>s keep them keyboard- and
 * screen-reader-friendly, and on phones they open the system picker.
 */
export default function FilterBar({ options }) {
  const { state, actions } = useFilters();
  const rounds = Array.from(
    { length: options.rounds.max - options.rounds.min + 1 },
    (_, i) => options.rounds.min + i,
  );
  const onChange = (name) => (event) => actions.setFilter(name, event.target.value);

  return (
    <fieldset className="filter-bar">
      <legend>Filters</legend>

      <label className="field">
        <span>Team</span>
        <select value={state.teamId} onChange={onChange('teamId')}>
          <option value="">All teams</option>
          {options.teams.map((team) => (
            <option key={team.id} value={team.id}>
              {team.name}
            </option>
          ))}
        </select>
      </label>

      <label className="field">
        <span>Position</span>
        <select value={state.position} onChange={onChange('position')}>
          <option value="">All positions</option>
          {options.positions.map((position) => (
            <option key={position} value={position}>
              {POSITION_NAMES[position] ?? position}
            </option>
          ))}
        </select>
      </label>

      <label className="field field--narrow">
        <span>From round</span>
        <select value={state.fromRound} onChange={onChange('fromRound')}>
          <option value="">{options.rounds.min}</option>
          {rounds.map((round) => (
            <option key={round} value={String(round)}>
              {round}
            </option>
          ))}
        </select>
      </label>

      <label className="field field--narrow">
        <span>To round</span>
        <select value={state.toRound} onChange={onChange('toRound')}>
          <option value="">{options.rounds.max}</option>
          {rounds.map((round) => (
            <option key={round} value={String(round)}>
              {round}
            </option>
          ))}
        </select>
      </label>

      <button
        type="button"
        className="button button--ghost"
        onClick={actions.resetFilters}
        disabled={!hasActiveFilters(state)}
      >
        Reset filters
      </button>
    </fieldset>
  );
}
