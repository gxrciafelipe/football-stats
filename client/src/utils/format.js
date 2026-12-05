/** Small presentation helpers shared by components. */

/** "Bruno Lima Souza" -> "B. Souza": fits inside small zones. */
export function shortName(fullName) {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) return parts[0];
  return `${parts[0][0]}. ${parts.at(-1)}`;
}

/** 3273 -> "3,273" */
export function formatNumber(value) {
  return new Intl.NumberFormat('en-US').format(value);
}

/** Share of a total as a whole percentage; 0 when the total is 0. */
export function percentOf(part, total) {
  return total === 0 ? 0 : Math.round((part / total) * 100);
}

const THIRDS = ['Defensive third', 'Middle third', 'Attacking third'];
const LANES = ['left flank', 'left centre', 'right centre', 'right flank'];

/**
 * Describes where a zone sits on the pitch in football terms,
 * e.g. column 5 of 6, row 0 of 4 -> "Attacking third, left flank".
 */
export function describeZone(col, row, cols, rows) {
  const third = THIRDS[Math.min(Math.floor(((col + 0.5) / cols) * 3), 2)];
  const lane = LANES[Math.min(Math.floor(((row + 0.5) / rows) * 4), 3)];
  return `${third}, ${lane}`;
}

/** Plural names for the position filter. */
export const POSITION_NAMES = {
  GK: 'Goalkeepers',
  DEF: 'Defenders',
  MID: 'Midfielders',
  FWD: 'Forwards',
};

/**
 * Short human summary of the active filters for the pitch title,
 * e.g. "Flamengo · Defenders · Rounds 2–4". Empty when nothing is filtered.
 */
export function describeFilters({ teamId, position, fromRound, toRound }, { teams, rounds }) {
  const parts = [];
  if (teamId) parts.push(teams.find((team) => team.id === teamId)?.name ?? teamId);
  if (position) parts.push(POSITION_NAMES[position] ?? position);
  if (fromRound || toRound) {
    const from = fromRound || rounds.min;
    const to = toRound || rounds.max;
    parts.push(String(from) === String(to) ? `Round ${from}` : `Rounds ${from}–${to}`);
  }
  return parts.join(' · ');
}
