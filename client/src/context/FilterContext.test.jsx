import { render, renderHook, screen } from '@testing-library/react';
import {
  FilterProvider,
  filterReducer,
  hasActiveFilters,
  initialFilterState,
  useFilters,
} from './FilterContext.jsx';

const set = (state, name, value) => filterReducer(state, { type: 'SET_FILTER', name, value });

describe('filterReducer', () => {
  it('sets the metric, a filter and the selected zone', () => {
    let state = filterReducer(initialFilterState, { type: 'SET_METRIC', metric: 'shots' });
    state = set(state, 'teamId', 'santos');
    state = filterReducer(state, { type: 'SELECT_ZONE', zoneId: 7 });
    expect(state).toMatchObject({ metric: 'shots', teamId: 'santos', selectedZoneId: 7 });
  });

  it('changes the grid and clears the selected zone', () => {
    const state = filterReducer(
      { ...initialFilterState, selectedZoneId: 5 },
      { type: 'SET_GRID', grid: '12x8' },
    );
    expect(state).toMatchObject({ grid: '12x8', selectedZoneId: null });
  });

  it('toggles the heatmap', () => {
    const off = filterReducer(initialFilterState, { type: 'TOGGLE_HEATMAP' });
    expect(off.heatmap).toBe(false);
    expect(filterReducer(off, { type: 'TOGGLE_HEATMAP' }).heatmap).toBe(true);
  });

  it('keeps fromRound <= toRound by moving the other end', () => {
    let state = set(initialFilterState, 'toRound', '2');
    state = set(state, 'fromRound', '4');
    expect(state).toMatchObject({ fromRound: '4', toRound: '4' });

    state = set(state, 'toRound', '1');
    expect(state).toMatchObject({ fromRound: '1', toRound: '1' });
  });

  it('resets every filter but keeps the metric and selection', () => {
    let state = { ...initialFilterState, metric: 'tackles', selectedZoneId: 3 };
    state = set(set(state, 'teamId', 'remo'), 'position', 'GK');
    state = filterReducer(state, { type: 'RESET_FILTERS' });
    expect(state).toEqual({ ...initialFilterState, metric: 'tackles', selectedZoneId: 3 });
    expect(hasActiveFilters(state)).toBe(false);
  });

  it('rejects unknown actions', () => {
    expect(() => filterReducer(initialFilterState, { type: 'NOPE' })).toThrow(
      /Unknown filter action/,
    );
  });
});

describe('FilterProvider / useFilters', () => {
  it('broadcasts changes to every subscriber', () => {
    function Title() {
      const { state } = useFilters();
      return <h2>{state.teamId || 'all'}</h2>;
    }
    let api;
    function Control() {
      api = useFilters().actions;
      return null;
    }
    const { rerender } = render(
      <FilterProvider>
        <Title />
        <Control />
      </FilterProvider>,
    );
    expect(screen.getByRole('heading')).toHaveTextContent('all');

    api.setFilter('teamId', 'bahia');
    rerender(
      <FilterProvider>
        <Title />
        <Control />
      </FilterProvider>,
    );
    expect(screen.getByRole('heading')).toHaveTextContent('bahia');
  });

  it('must be used inside the provider', () => {
    expect(() => renderHook(() => useFilters())).toThrow(/inside <FilterProvider>/);
  });
});
