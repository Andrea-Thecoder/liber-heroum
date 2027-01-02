import { error, redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { AccountGoneError, ensureAppUser } from '#lib/api/me.js';
import { siteLimits } from '#lib/limits/limits.svelte.js';
import { accountSync } from '#lib/settings/account.js';
import { auth } from '#lib/auth/auth.svelte.js';
import { loginPath } from '#lib/auth/return-path.js';
import { decideAccess } from '#lib/auth/roles.js';
import { recallError, rememberError } from '#lib/ui/flash-error.js';
import type { LayoutLoad } from './$types';

async function signOutWith(reason: string, keepDrafts = true): Promise<never> {
	const message = `${reason.replace(/\.$/, '')}. La sessione è stata chiusa.`;
	rememberError(message);
	try {
		await auth.logout({ keepDrafts });
	} catch {
		recallError();
		error(502, message);
	}
	return new Promise<never>(() => undefined);
}

export const load: LayoutLoad = async ({ url }) => {
	await auth.init();

	if (auth.status === 'error') {
		redirect(307, resolve('/'));
	}

	const decision = decideAccess(auth.status, auth.user?.roles ?? []);
	if (decision === 'login' || decision === 'wait') {
		redirect(307, loginPath(url.href, url.origin));
	}
	if (decision === 'forbidden') {
		return signOutWith('Il tuo account non ha ancora i permessi per usare Liber Heroum.');
	}

	let failure: string | null = null;
	let accountGone = false;
	try {
		await ensureAppUser();
	} catch (cause) {
		accountGone = cause instanceof AccountGoneError;
		failure = cause instanceof Error ? cause.message : 'Errore sconosciuto.';
	}
	if (failure !== null) {
		return signOutWith(failure, !accountGone);
	}

	await Promise.all([accountSync.run(), siteLimits.load()]);

	return {};
};
