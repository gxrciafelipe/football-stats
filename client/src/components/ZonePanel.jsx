import { useEffect } from 'react';
import TeamBadge from './TeamBadge.jsx';
import { describeZone, formatNumber } from '../utils/format.js';

/**
 * Details of the selected zone, under the pitch: who leads it and the top 5 players,
 * each with their count, their share of every counted action in the zone, and a bar
 * scaled to the leader's count.
 * Opens when a zone is clicked (or chosen with Enter); closes with the × button or Esc.
 */
export default function ZonePanel({ zone, grid, metric, players, onClose }) {
  const open = Boolean(zone);

  // Esc closes the panel from anywhere on the page while it is open
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!zone) {
    return (
      <section className="spotlight" aria-label="Zone details">
        <h2>Zone details</h2>
        <p className="muted">
          Select a zone on the pitch to see its top 5 players. Press Esc to close it again.
        </p>
      </section>
    );
  }

  const where = describeZone(zone.col, zone.row, grid.cols, grid.rows);

  return (
    <section className="spotlight" aria-labelledby="zone-panel-title" aria-live="polite">
      <div className="spotlight__header">
        <h2 id="zone-panel-title">
          Zone {zone.zoneId + 1} <span className="muted">· {where}</span>
        </h2>
        <button
          type="button"
          className="icon-button"
          onClick={onClose}
          aria-label="Close zone details"
        >
          ×
        </button>
      </div>

      <p className="muted">
        {formatNumber(zone.total)} {metric.label.toLowerCase()} recorded in this zone.
      </p>

      <ZonePlayers players={players} metric={metric} />
    </section>
  );
}

/** The ranked list, or its loading / error / empty state. */
function ZonePlayers({ players, metric }) {
  if (players.status === 'loading' || players.status === 'idle') {
    return (
      <p className="muted" role="status">
        <span className="spinner" aria-hidden="true" /> Loading the top players…
      </p>
    );
  }
  if (players.status === 'error') {
    return (
      <p className="status--inline-error" role="alert">
        Couldn’t load the top players. {players.error?.message}
      </p>
    );
  }
  if (players.data.players.length === 0) {
    return <p className="muted">Nobody recorded {metric.label.toLowerCase()} here.</p>;
  }

  // Bars are drawn relative to the zone leader, so differences between players are visible
  const topCount = players.data.players[0].count;

  return (
    <ol className="ranking" aria-label={`Top players for ${metric.label.toLowerCase()}`}>
      {players.data.players.map((player) => (
        <li key={player.playerId} className="ranking__row">
          <span className="ranking__rank">{player.rank}</span>
          <TeamBadge team={player.team} size={32} />
          <span className="ranking__who">
            <strong>{player.name}</strong>
            <span className="muted">
              {player.team.name} · {player.position}
            </span>
          </span>
          <span className="ranking__bar" aria-hidden="true">
            <span style={{ width: `${(player.count / topCount) * 100}%` }} />
          </span>
          <span className="ranking__count">
            {formatNumber(player.count)} <span className="muted">({player.share}%)</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
