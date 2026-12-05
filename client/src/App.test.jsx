import { vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App.jsx';
import {
  filtersResponse,
  jsonResponse,
  zonePlayersResponse,
  zonesResponse,
} from './test/fixtures.js';
import { DEFAULT_METRICS } from './hooks/useMetrics.js';
import { ONBOARDING_KEY } from './hooks/useOnboarding.js';

/**
 * Fake API: answers /api/metrics, /api/filters and /api/zones like the real server.
 * `failZones` makes the first zones request fail as if the network were down.
 */
function mockApi({ failZones = false } = {}) {
  let zoneCalls = 0;
  const fetchMock = vi.fn(async (url) => {
    const { pathname, searchParams } = new URL(url, 'http://localhost');
    if (pathname === '/api/metrics') return jsonResponse({ metrics: DEFAULT_METRICS });
    if (pathname === '/api/filters') return jsonResponse(filtersResponse);
    const players = pathname.match(/^\/api\/zones\/(\d+)\/players$/);
    if (players) return jsonResponse(zonePlayersResponse({ zoneId: Number(players[1]) }));
    zoneCalls += 1;
    if (failZones && zoneCalls === 1) throw new TypeError('Failed to fetch');
    return jsonResponse(
      zonesResponse({
        metric: searchParams.get('metric'),
        cols: Number(searchParams.get('cols')),
        rows: Number(searchParams.get('rows')),
      }),
    );
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const zoneButtons = () => screen.findAllByRole('button', { name: /^Zone \d+/ });

describe('App', () => {
  // Most tests are about a returning visitor, who has already closed the guide
  beforeEach(() => window.localStorage.setItem(ONBOARDING_KEY, '1'));
  afterEach(() => {
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it('loads the zones and draws the pitch', async () => {
    mockApi();
    render(<App />);

    expect(screen.getByRole('status')).toHaveTextContent(/loading zones/i);
    expect(
      await screen.findByRole('heading', { name: /completed passes: leader/i }),
    ).toBeInTheDocument();
    expect(await zoneButtons()).toHaveLength(24);
    expect(screen.getByRole('note')).toHaveTextContent(/demo data/i);
  });

  it('opens the top 5 of a clicked zone and closes it with Esc', async () => {
    const fetchMock = mockApi();
    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: /^Zone 8:/ }));

    expect(await screen.findByRole('list', { name: /top players/i })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')[0]).toHaveTextContent('Alan Costa');
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/zones/7/players?metric=passes&cols=6&rows=4&limit=5',
      expect.any(Object),
    );

    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('list', { name: /top players/i })).not.toBeInTheDocument();
    expect(screen.getByText(/select a zone/i)).toBeInTheDocument();
  });

  it('switches metric without reloading the page', async () => {
    const fetchMock = mockApi();
    render(<App />);
    await screen.findByRole('heading', { name: /completed passes: leader/i });

    await userEvent.click(screen.getByRole('radio', { name: 'Shots' }));

    expect(await screen.findByRole('heading', { name: /shots: leader/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Zone 8:/ })).toHaveAccessibleName(
      'Zone 8: Caio Dias, Palmeiras, 9 shots',
    );
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/zones?metric=shots&cols=6&rows=4',
      expect.any(Object),
    );
  });

  it('shows an error with a retry button when the API fails, and recovers', async () => {
    mockApi({ failZones: true });
    render(<App />);

    expect(await screen.findByRole('alert')).toHaveTextContent(/could not reach the server/i);

    await userEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(await zoneButtons()).toHaveLength(24);
  });

  it('filters by team and position, and resets the filters', async () => {
    const fetchMock = mockApi();
    render(<App />);
    await screen.findByRole('heading', { name: /completed passes: leader/i });
    await screen.findByRole('option', { name: 'Flamengo' });

    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Team' }), 'flamengo');
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Position' }), 'DEF');

    expect(
      await screen.findByRole('heading', { name: /leader in each zone · Flamengo · Defenders/ }),
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/zones?metric=passes&cols=6&rows=4&team=flamengo&position=DEF',
      expect.any(Object),
    );

    await userEvent.click(screen.getByRole('button', { name: 'Reset filters' }));
    expect(screen.getByRole('combobox', { name: 'Team' })).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Reset filters' })).toBeDisabled();
  });

  it('filters by round range', async () => {
    const fetchMock = mockApi();
    render(<App />);
    await screen.findByRole('heading', { name: /completed passes: leader/i });

    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'From round' }), '2');
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'To round' }), '3');

    expect(await screen.findByRole('heading', { name: /· Rounds 2–3/ })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/zones?metric=passes&cols=6&rows=4&fromRound=2&toRound=3',
      expect.any(Object),
    );
  });

  it('switches to the fine 12 × 8 grid', async () => {
    const fetchMock = mockApi();
    render(<App />);
    expect(await zoneButtons()).toHaveLength(24);

    await userEvent.click(screen.getByRole('radio', { name: '12 × 8' }));

    await waitFor(async () => expect(await zoneButtons()).toHaveLength(96));
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/zones?metric=passes&cols=12&rows=8',
      expect.any(Object),
    );
  });

  it('shows the heatmap legend and can turn the heatmap off', async () => {
    mockApi();
    render(<App />);
    await zoneButtons();

    const legend = screen.getByLabelText(/heatmap legend/i);
    expect(legend).toHaveTextContent('Completed passes per zone');
    expect(legend).toHaveTextContent('400 (busiest)');

    await userEvent.click(screen.getByRole('checkbox', { name: 'Heatmap' }));
    expect(screen.queryByLabelText(/heatmap legend/i)).not.toBeInTheDocument();
  });

  it('shows the guide on a first visit, and reopens it from "How it works"', async () => {
    window.localStorage.clear();
    mockApi();
    render(<App />);

    expect(screen.getByRole('dialog', { name: 'Pick an action' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Skip' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'How it works' }));
    expect(screen.getByRole('dialog', { name: 'Pick an action' })).toBeInTheDocument();
  });
});
