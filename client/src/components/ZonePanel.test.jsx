import { vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ZonePanel from './ZonePanel.jsx';
import { zonePlayersResponse, zonesResponse } from '../test/fixtures.js';

const data = zonesResponse();
const zone = { ...data.zones[7], total: 50 };
const loaded = { status: 'success', data: zonePlayersResponse(), error: null };

function renderPanel(props = {}) {
  const onClose = vi.fn();
  render(
    <ZonePanel
      zone={zone}
      grid={data.grid}
      metric={data.metric}
      players={loaded}
      onClose={onClose}
      {...props}
    />,
  );
  return { onClose };
}

describe('ZonePanel', () => {
  it('invites the user to pick a zone when none is selected', () => {
    renderPanel({ zone: null });
    expect(screen.getByText(/select a zone/i)).toBeInTheDocument();
  });

  it('lists the ranked top players with counts and shares', () => {
    renderPanel();

    expect(screen.getByRole('heading')).toHaveTextContent('Zone 8 · Defensive third, left centre');
    expect(screen.getByText('50 completed passes recorded in this zone.')).toBeInTheDocument();
    const rows = screen.getAllByRole('listitem');
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent('1');
    expect(rows[0]).toHaveTextContent('Alan Costa');
    expect(rows[0]).toHaveTextContent('Palmeiras · FWD');
    expect(rows[0]).toHaveTextContent('9 (18%)');
  });

  it('closes with the × button and with Esc', async () => {
    const { onClose } = renderPanel();

    await userEvent.click(screen.getByRole('button', { name: 'Close zone details' }));
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('shows loading, error and empty states', () => {
    const { rerender } = render(
      <ZonePanel
        zone={zone}
        grid={data.grid}
        metric={data.metric}
        players={{ status: 'loading' }}
        onClose={() => {}}
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent(/loading the top players/i);

    rerender(
      <ZonePanel
        zone={zone}
        grid={data.grid}
        metric={data.metric}
        players={{ status: 'error', error: new Error('Server down.') }}
        onClose={() => {}}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Server down.');

    rerender(
      <ZonePanel
        zone={zone}
        grid={data.grid}
        metric={data.metric}
        players={{ status: 'success', data: { players: [] } }}
        onClose={() => {}}
      />,
    );
    expect(screen.getByText('Nobody recorded completed passes here.')).toBeInTheDocument();
  });
});
