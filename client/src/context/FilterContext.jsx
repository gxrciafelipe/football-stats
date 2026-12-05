import { createContext, useContext, useMemo, useReducer } from 'react';
import { DEFAULT_GRID } from '../utils/grids.js';

/**
 * Shared view state: the chosen metric, grid, filters and selected zone (Observer pattern).
 *
 * One reducer owns the state and React Context broadcasts it. Every component that reads
 * useFilters() subscribes automatically: when a filter changes, the pitch title, the
 * pitch, the filter bar and the zone panel all re-render together, without any of them
 * passing callbacks to each other. Changes go through named actions, which keeps the
 * update rules (like keeping fromRound <= toRound) in one testable place.
 */

/** Filter values are strings, as form controls give them; '' means "no filter". */
export const initialFilterState = {
  metric: 'passes',
  grid: DEFAULT_GRID,
  heatmap: true,
  teamId: '',
  position: '',
  fromRound: '',
  toRound: '',
  selectedZoneId: null,
};

export const FILTER_NAMES = ['teamId', 'position', 'fromRound', 'toRound'];

/** Pure state transitions, exported for unit tests. */
export function filterReducer(state, action) {
  switch (action.type) {
    case 'SET_METRIC':
      return { ...state, metric: action.metric };

    case 'SET_FILTER': {
      const next = { ...state, [action.name]: action.value };
      // Keep the round range valid: moving one end past the other drags the other along
      const from = Number(next.fromRound);
      const to = Number(next.toRound);
      if (next.fromRound !== '' && next.toRound !== '' && from > to) {
        if (action.name === 'fromRound') next.toRound = next.fromRound;
        else next.fromRound = next.toRound;
      }
      return next;
    }

    case 'SET_GRID':
      // Zone ids mean different areas on another grid, so the selection is cleared
      return { ...state, grid: action.grid, selectedZoneId: null };

    case 'TOGGLE_HEATMAP':
      return { ...state, heatmap: !state.heatmap };

    case 'RESET_FILTERS':
      return { ...state, teamId: '', position: '', fromRound: '', toRound: '' };

    case 'SELECT_ZONE':
      return { ...state, selectedZoneId: action.zoneId };

    default:
      throw new Error(`Unknown filter action: ${action.type}`);
  }
}

/** True when at least one filter narrows the data. */
export function hasActiveFilters(state) {
  return FILTER_NAMES.some((name) => state[name] !== '');
}

const FilterContext = createContext(null);

/** Provides the shared state to everything inside it. */
export function FilterProvider({ children, initialState = initialFilterState }) {
  const [state, dispatch] = useReducer(filterReducer, initialState);

  // Named actions so components never build action objects by hand
  const actions = useMemo(
    () => ({
      setMetric: (metric) => dispatch({ type: 'SET_METRIC', metric }),
      setGrid: (grid) => dispatch({ type: 'SET_GRID', grid }),
      toggleHeatmap: () => dispatch({ type: 'TOGGLE_HEATMAP' }),
      setFilter: (name, value) => dispatch({ type: 'SET_FILTER', name, value }),
      resetFilters: () => dispatch({ type: 'RESET_FILTERS' }),
      selectZone: (zoneId) => dispatch({ type: 'SELECT_ZONE', zoneId }),
    }),
    [],
  );

  const value = useMemo(() => ({ state, actions }), [state, actions]);
  return <FilterContext.Provider value={value}>{children}</FilterContext.Provider>;
}

/** Subscribes a component to the shared state. */
export function useFilters() {
  const context = useContext(FilterContext);
  if (!context) throw new Error('useFilters must be used inside <FilterProvider>');
  return context;
}
