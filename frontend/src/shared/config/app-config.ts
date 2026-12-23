/**
 * Runtime config of the web app: /env.json, served next to index.html. Its keys come from
 * frontend/env.json.sample. One build serves every environment: the deploy mounts the file.
 * It reaches the browser, so it never holds a secret.
 */
export interface AppConfig {
  /** Base URL of the API. Empty: the same origin (the Vite proxy in dev, nginx in prod). */
  API_URL: string;
}

// Unit tests render without /env.json: the API is then on the same origin.
let current: AppConfig = { API_URL: '' };

export function appConfig(): AppConfig {
  return current;
}

/** Loads /env.json before the first render. Rejects with a message that names the problem. */
export async function loadAppConfig(fetchFn: typeof fetch = fetch): Promise<AppConfig> {
  const response = await fetchFn('/env.json', { cache: 'no-store' });
  if (!response.ok) throw new Error(`/env.json answered ${response.status}`);
  const data = (await response.json()) as Partial<Record<keyof AppConfig, unknown>>;
  if (typeof data.API_URL !== 'string') throw new Error('/env.json: API_URL must be a string');
  current = { API_URL: data.API_URL };
  return current;
}
