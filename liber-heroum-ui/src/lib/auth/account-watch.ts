import { listenNotFound } from '#lib/api/index.js';
import { accountIsGone } from '#lib/api/me.js';
import { auth } from '#lib/auth/auth.svelte.js';
import { recallError, rememberError } from '#lib/ui/flash-error.js';

export const ACCOUNT_GONE_MESSAGE = 'Questo account non esiste più. La sessione è stata chiusa.';

async function leaveIfGone(): Promise<void> {
	if (!(await accountIsGone())) {
		return;
	}
	rememberError(ACCOUNT_GONE_MESSAGE);
	try {
		await auth.logout();
	} catch {
		recallError();
	}
}

export function watchAccount(): () => void {
	let checking = false;

	async function check(): Promise<void> {
		if (checking) {
			return;
		}
		checking = true;
		await leaveIfGone();
		checking = false;
	}

	function checkWhenVisible(): void {
		if (document.visibilityState === 'visible') {
			void check();
		}
	}

	listenNotFound(() => void check());
	document.addEventListener('visibilitychange', checkWhenVisible);
	return () => {
		listenNotFound(undefined);
		document.removeEventListener('visibilitychange', checkWhenVisible);
	};
}
