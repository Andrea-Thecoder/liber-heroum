import { goto } from '$app/navigation';
import { resolve } from '$app/paths';
import { access } from '#lib/access/gateway.js';
import { AccessError } from '#lib/access/problems.js';
import { syncAppUser } from '#lib/api/me.js';
import { auth } from '#lib/auth/auth.svelte.js';

export type EmailOutcome =
	{ status: 'none' } | { status: 'changed'; email: string } | { status: 'failed'; message: string };

const SERVICE_FAILED =
	'L’indirizzo è cambiato, ma il servizio non è stato aggiornato. Si allinea al prossimo accesso.';

export type ResendOutcome = 'sent' | 'too-soon' | 'nothing-pending' | 'failed';

export function startEmailChange(): Promise<void> {
	return goto(resolve('/cambia-email'));
}

export async function finishEmailChange(shown: string): Promise<EmailOutcome> {
	if ((auth.user?.pendingEmail ?? null) !== null) {
		try {
			await auth.refreshUser();
		} catch {
			return { status: 'none' };
		}
	}
	const current = auth.user?.email ?? null;
	if (current === null || current.toLowerCase() === shown.toLowerCase()) {
		return { status: 'none' };
	}
	try {
		await syncAppUser();
	} catch {
		return { status: 'failed', message: SERVICE_FAILED };
	}
	return { status: 'changed', email: current };
}

export async function resendEmailChange(): Promise<ResendOutcome> {
	try {
		await auth.refreshUser();
		const pending = auth.user?.pendingEmail ?? null;
		if (pending === null) {
			return 'nothing-pending';
		}
		await access.resendEmailChange(pending);
		return 'sent';
	} catch (cause) {
		return cause instanceof AccessError && cause.reason === 'too-soon' ? 'too-soon' : 'failed';
	}
}
