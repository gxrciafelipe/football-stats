import { SeedDataProvider } from './SeedDataProvider.js';
import { CachedDataProvider } from './CachedDataProvider.js';

/**
 * Registry of data sources the app can run on. To add a licensed API later:
 * write ApiDataProvider extends DataProvider, add one line here, then set
 * DATA_PROVIDER=api on Render.
 */
const PROVIDERS = {
  seed: (options) => new SeedDataProvider(options),
};

/**
 * Builds the provider named by DATA_PROVIDER (default "seed") and wraps it in the cache.
 * @param {{ name?: string, cache?: boolean, [option: string]: unknown }} [options]
 */
export function createDataProvider({ name = 'seed', cache = true, ...options } = {}) {
  const build = PROVIDERS[name];
  if (!build) {
    throw new Error(
      `Unknown DATA_PROVIDER "${name}". Use one of: ${Object.keys(PROVIDERS).join(', ')}.`,
    );
  }
  const provider = build(options);
  return cache ? new CachedDataProvider(provider) : provider;
}

export { DataProvider } from './DataProvider.js';
export { SeedDataProvider } from './SeedDataProvider.js';
export { CachedDataProvider } from './CachedDataProvider.js';
