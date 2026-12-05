import { useEffect, useState } from 'react';
import { apiGet } from '../api/client.js';

/** Used until GET /api/filters answers, or if it fails: "All" choices still work. */
export const DEFAULT_FILTER_OPTIONS = {
  teams: [],
  positions: ['GK', 'DEF', 'MID', 'FWD'],
  rounds: { min: 1, max: 5 },
};

/** Loads the clubs, positions and round range the filter bar offers. */
export function useFilterOptions() {
  const [options, setOptions] = useState(DEFAULT_FILTER_OPTIONS);

  useEffect(() => {
    const controller = new AbortController();
    apiGet('/api/filters', { signal: controller.signal })
      .then((body) => setOptions({ ...DEFAULT_FILTER_OPTIONS, ...body }))
      .catch(() => {
        // Keep the defaults; the pitch itself reports a real outage
      });
    return () => controller.abort();
  }, []);

  return options;
}
