/**
 * DataProvider: the contract every data source implements (Strategy pattern, design pattern #2).
 *
 * Services only talk to this interface, never to a concrete source. Today the app uses
 * SeedDataProvider (generated demo data); a licensed football API can be added later as
 * another provider, picked by the DATA_PROVIDER environment variable, without touching
 * services, controllers or the client. That isolates the project's biggest risk
 * (where the data comes from, risk R1) in one replaceable class.
 *
 * Filters accepted by getEvents():
 *   { teamId?: string, position?: 'GK'|'DEF'|'MID'|'FWD', fromRound?: number, toRound?: number }
 */
export class DataProvider {
  /** @returns {{ source: string, demo: boolean }} where the data comes from */
  describe() {
    throw new Error(`${this.constructor.name} must implement describe()`);
  }

  /** @returns {object[]} every club, with badge colours */
  getTeams() {
    throw new Error(`${this.constructor.name} must implement getTeams()`);
  }

  /** @returns {object|undefined} one club by id */
  // eslint-disable-next-line no-unused-vars
  getTeam(_id) {
    throw new Error(`${this.constructor.name} must implement getTeam(id)`);
  }

  /** @returns {object|undefined} one player by id */
  // eslint-disable-next-line no-unused-vars
  getPlayer(_id) {
    throw new Error(`${this.constructor.name} must implement getPlayer(id)`);
  }

  /** @returns {{ min: number, max: number }} the first and last round with data */
  getRoundRange() {
    throw new Error(`${this.constructor.name} must implement getRoundRange()`);
  }

  /**
   * @param {object} [_filters] see the filters described above
   * @returns {object[]} events matching every given filter
   */
  // eslint-disable-next-line no-unused-vars
  getEvents(_filters) {
    throw new Error(`${this.constructor.name} must implement getEvents(filters)`);
  }
}

/** True when an event passes every filter that was given (missing filters match everything). */
export function matchesFilters(event, player, { teamId, position, fromRound, toRound } = {}) {
  if (teamId && event.teamId !== teamId) return false;
  if (position && player.position !== position) return false;
  if (fromRound !== undefined && event.round < fromRound) return false;
  if (toRound !== undefined && event.round > toRound) return false;
  return true;
}
