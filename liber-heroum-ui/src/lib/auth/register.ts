import { auth } from './auth.svelte.js';

export function registerToApp(): void {
	void auth.register();
}
