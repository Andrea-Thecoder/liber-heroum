import { AuthClient, type GoTrueClient } from '@supabase/auth-js';
import { getEnv } from '#lib/env.js';
import { sessionStore } from './session-store.js';

export const SESSION_KEY = 'liber-heroum:session';

let client: GoTrueClient | undefined;

export function getAuthClient(): GoTrueClient {
	if (client === undefined) {
		const env = getEnv();
		client = new AuthClient({
			url: `${env.VITE_SUPABASE_URL.replace(/\/+$/, '')}/auth/v1`,
			headers: { apikey: env.VITE_SUPABASE_PUBLISHABLE_KEY },
			storage: sessionStore,
			storageKey: SESSION_KEY,
			persistSession: true,
			autoRefreshToken: true,
			detectSessionInUrl: false,
			flowType: 'implicit'
		});
	}
	return client;
}
