import { redirect } from '@sveltejs/kit';
import { auth } from './auth.svelte.js';
import { loginPath } from './return-path.js';

export async function requireSession(url: Pick<URL, 'href' | 'origin'>): Promise<void> {
	await auth.init();
	if (auth.status !== 'authenticated') {
		redirect(307, loginPath(url.href, url.origin));
	}
}
