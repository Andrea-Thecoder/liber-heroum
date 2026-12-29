import { auth } from '#lib/auth/auth.svelte.js';
import { getEnv } from '#lib/env.js';
import { createApiClient, type ApiClient } from '#lib/api/client.js';

let instance: ApiClient | undefined;
let notFoundListener: (() => void) | undefined;

export function listenNotFound(listener: (() => void) | undefined): void {
	notFoundListener = listener;
}

export function getApi(): ApiClient {
	instance ??= createApiClient({
		baseUrl: getEnv().VITE_API_BASE_URL,
		getToken: () => auth.getToken(),
		onNotFound: () => notFoundListener?.()
	});
	return instance;
}
