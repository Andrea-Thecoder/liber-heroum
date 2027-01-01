import { auth } from '#lib/auth/auth.svelte.js';
import { forgetCrowded } from '#lib/book/crowded.js';
import { forgetPlace } from '#lib/tutorial/place.js';
import { rememberNotice } from '#lib/ui/flash-error.js';

export const ACCOUNT_DELETED = 'Il tuo account è stato eliminato.';

export async function closeAccount(): Promise<void> {
	await auth.forgetDeletedAccount();
	forgetPlace();
	forgetCrowded();
	rememberNotice(ACCOUNT_DELETED);
	window.location.assign(window.location.origin);
}
