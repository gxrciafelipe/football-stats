import { useCallback } from 'react';
import Pitch from './components/Pitch.jsx';
import ZonePanel from './components/ZonePanel.jsx';
import DemoBanner from './components/DemoBanner.jsx';
import StatusMessage from './components/StatusMessage.jsx';
import MetricSelector from './components/MetricSelector.jsx';
import GridSelector from './components/GridSelector.jsx';
import HeatmapLegend from './components/HeatmapLegend.jsx';
import OnboardingGuide from './components/OnboardingGuide.jsx';
import FilterBar from './components/FilterBar.jsx';
import { FilterProvider, useFilters } from './context/FilterContext.jsx';
import { useZones } from './hooks/useZones.js';
import { useMetrics } from './hooks/useMetrics.js';
import { useFilterOptions } from './hooks/useFilterOptions.js';
import { useZonePlayers } from './hooks/useZonePlayers.js';
import { useMediaQuery } from './hooks/useMediaQuery.js';
import { useOnboarding } from './hooks/useOnboarding.js';
import { gridById } from './utils/grids.js';
import { describeFilters } from './utils/format.js';

/** Root component: provides the shared filter state to the whole page. */
export default function App() {
  return (
    <FilterProvider>
      <Dashboard />
    </FilterProvider>
  );
}

/**
 * The page. It reads the shared state from FilterContext, loads data through hooks
 * and composes the view; the components below only render what they are given.
 */
function Dashboard() {
  const { state, actions } = useFilters();
  const metrics = useMetrics();
  const options = useFilterOptions();
  const narrow = useMediaQuery('(max-width: 600px)');
  const onboarding = useOnboarding();
  const { cols, rows } = gridById(state.grid);
  const query = { metric: state.metric, cols, rows, filters: state };
  const { status, data, error, retry } = useZones(query);
  const players = useZonePlayers(state.selectedZoneId, query);
  const updating = Boolean(data) && status === 'loading';

  const selectedZone = data?.zones.find((zone) => zone.zoneId === state.selectedZoneId) ?? null;
  const filterSummary = describeFilters(state, options);
  const closePanel = useCallback(() => actions.selectZone(null), [actions]);

  return (
    <div className="app">
      <header className="app-header">
        <button
          type="button"
          className="button button--ghost help-button"
          onClick={onboarding.reopen}
        >
          How it works
        </button>
        <h1>Brasileirão Action Zones</h1>
        <p className="tagline">
          Who owns each area of the pitch? Série A 2026, rounds {options.rounds.min}–
          {options.rounds.max}.
        </p>
      </header>

      <main className="app-main">
        <DemoBanner source={data?.source} />

        <div className="toolbar" data-tour="metric">
          <MetricSelector metrics={metrics} value={state.metric} onChange={actions.setMetric} />
          <GridSelector value={state.grid} onChange={actions.setGrid} narrow={narrow} />
          <label className="toggle">
            <input type="checkbox" checked={state.heatmap} onChange={actions.toggleHeatmap} />
            Heatmap
          </label>
          {updating && (
            <span className="updating" role="status">
              <span className="spinner" aria-hidden="true" /> Updating…
            </span>
          )}
        </div>
        <FilterBar options={options} />

        {data && (
          <h2 className="pitch-title">
            {data.metric.label}: leader in each zone
            {filterSummary && <span className="pitch-title__filters"> · {filterSummary}</span>}
          </h2>
        )}

        <StatusMessage status={data ? null : status} error={error} onRetry={retry} />

        {data && (
          <>
            <div data-tour="pitch">
              <Pitch
                zones={data.zones}
                cols={data.grid.cols}
                rows={data.grid.rows}
                unit={data.metric.unit}
                selectedZoneId={state.selectedZoneId}
                onSelectZone={actions.selectZone}
                busy={updating}
                heatmap={state.heatmap}
              />
              {state.heatmap && (
                <HeatmapLegend
                  maxTotal={Math.max(0, ...data.zones.map((zone) => zone.total))}
                  label={data.metric.label}
                />
              )}
            </div>
            <div data-tour="panel">
              <ZonePanel
                zone={selectedZone}
                grid={data.grid}
                metric={data.metric}
                players={players}
                onClose={closePanel}
              />
            </div>
          </>
        )}
      </main>

      <OnboardingGuide open={onboarding.open} onDismiss={onboarding.dismiss} />

      <footer className="app-footer">
        <p>
          Built with React and Node.js ·{' '}
          <a href="https://github.com/gxrciafelipe/football-stats">Source on GitHub</a>
        </p>
      </footer>
    </div>
  );
}
