import { useEffect, useState } from 'react';
import { apiGet, zonePlayersPath } from '../api/client.js';

/**
 * Loads the top players of the selected zone. Does nothing while no zone is selected.
 * Like useZones, a newer selection aborts an older request still in flight.
 *
 * @returns {{ status: 'idle'|'loading'|'success'|'error', data: object|null, error: Error|null }}
 */
export function useZonePlayers(zoneId, query) {
  const [state, setState] = useState({ status: 'idle', data: null, error: null });
  const path = zoneId === null ? null : zonePlayersPath(zoneId, query);

  useEffect(() => {
    if (path === null) {
      setState({ status: 'idle', data: null, error: null });
      return undefined;
    }
    const controller = new AbortController();
    setState({ status: 'loading', data: null, error: null });

    apiGet(path, { signal: controller.signal })
      .then((data) => setState({ status: 'success', data, error: null }))
      .catch((error) => {
        if (error.name === 'AbortError') return;
        setState({ status: 'error', data: null, error });
      });

    return () => controller.abort();
  }, [path]);

  return state;
}
