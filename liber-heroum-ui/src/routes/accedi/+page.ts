import { redirect } from '@sveltejs/kit';
import { auth } from '#lib/auth/auth.svelte.js';
import { returnPath } from '#lib/auth/return-path.js';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ url }) => {
	await auth.init();
	if (auth.status === 'authenticated') {
		redirect(307, returnPath(url));
	}
};
