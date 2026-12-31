import { getEnv } from '#lib/env.js';
import { createApiClient, type ApiClient } from './client.js';

let instance: ApiClient | undefined;

export function getPublicApi(): ApiClient {
	instance ??= createApiClient({ baseUrl: getEnv().VITE_API_BASE_URL });
	return instance;
}
