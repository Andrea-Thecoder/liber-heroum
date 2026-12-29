import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { accountIsGone, logout, listeners } = vi.hoisted(() => ({
	accountIsGone: vi.fn<() => Promise<boolean>>(),
	logout: vi.fn<() => Promise<void>>(() => Promise.resolve()),
	listeners: { notFound: undefined as (() => void) | undefined }
}));

vi.mock('#lib/api/me.js', () => ({ accountIsGone }));
vi.mock('#lib/auth/auth.svelte.js', () => ({ auth: { logout } }));
vi.mock('#lib/api/index.js', () => ({
	listenNotFound: (listener: (() => void) | undefined) => {
		listeners.notFound = listener;
	}
}));

import { recallError } from '#lib/ui/flash-error.js';
import { settle } from '#lib/test-support.js';
import { ACCOUNT_GONE_MESSAGE, watchAccount } from './account-watch.js';

function comeBackToTheTab(): void {
	document.dispatchEvent(new Event('visibilitychange'));
}

describe('watchAccount', () => {
	let stop: () => void;

	beforeEach(() => {
		recallError();
		logout.mockClear();
		accountIsGone.mockReset();
		stop = watchAccount();
	});

	afterEach(() => {
		stop();
	});

	it('signs out with a message when something is not found and the account is gone', async () => {
		accountIsGone.mockResolvedValue(true);

		listeners.notFound?.();
		await settle();

		expect(logout).toHaveBeenCalledOnce();
		expect(recallError()).toBe(ACCOUNT_GONE_MESSAGE);
	});

	it('signs out when the user comes back to the tab and the account is gone', async () => {
		accountIsGone.mockResolvedValue(true);

		comeBackToTheTab();
		await settle();

		expect(logout).toHaveBeenCalledOnce();
	});

	it('stays in when something is not found but the account is there', async () => {
		accountIsGone.mockResolvedValue(false);

		listeners.notFound?.();
		await settle();

		expect(logout).not.toHaveBeenCalled();
		expect(recallError()).toBeNull();
	});

	it('asks only once while an answer is on its way', () => {
		accountIsGone.mockReturnValue(new Promise(() => undefined));

		listeners.notFound?.();
		comeBackToTheTab();

		expect(accountIsGone).toHaveBeenCalledOnce();
	});

	it('stops asking when the signed-in area is closed', () => {
		stop();

		comeBackToTheTab();

		expect(accountIsGone).not.toHaveBeenCalled();
		expect(listeners.notFound).toBeUndefined();
	});
});
