import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { auth, rememberNotice, assign } = vi.hoisted(() => ({
	auth: { forgetDeletedAccount: vi.fn<() => Promise<void>>() },
	rememberNotice: vi.fn<(message: string) => void>(),
	assign: vi.fn<(url: string) => void>()
}));

vi.mock('#lib/auth/auth.svelte.js', () => ({ auth }));
vi.mock('#lib/ui/flash-error.js', () => ({ rememberNotice }));

import { ACCOUNT_DELETED, closeAccount } from './account.js';

describe('account closing', () => {
	beforeEach(() => {
		auth.forgetDeletedAccount.mockReset();
		auth.forgetDeletedAccount.mockResolvedValue();
		rememberNotice.mockReset();
		assign.mockReset();
		vi.stubGlobal('window', { location: { origin: 'http://app.test', assign } });
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('forgets the session of the deleted account', async () => {
		await closeAccount();

		expect(auth.forgetDeletedAccount).toHaveBeenCalledOnce();
	});

	it('leaves a message for the home page', async () => {
		await closeAccount();

		expect(rememberNotice).toHaveBeenCalledWith(ACCOUNT_DELETED);
	});

	it('forgets where the tutorial was on this device', async () => {
		const kept = new Map([['lh.tutorial', '{"user":"lyra"}']]);
		vi.stubGlobal('localStorage', { removeItem: (key: string) => kept.delete(key) });

		await closeAccount();

		expect([...kept.keys()]).toEqual([]);
	});

	it('forgets the pages to tidy up of every diary and nothing else', async () => {
		const kept = new Map([
			['lh.crowded:d1', '[3]'],
			['lh.altro', 'resta'],
			['lh.crowded:d2', '[5,6]']
		]);
		vi.stubGlobal('localStorage', {
			get length() {
				return kept.size;
			},
			key: (index: number) => [...kept.keys()][index] ?? null,
			removeItem: (key: string) => kept.delete(key)
		});

		await closeAccount();

		expect([...kept.keys()]).toEqual(['lh.altro']);
	});

	it('goes back to the home without passing through the login page', async () => {
		await closeAccount();

		expect(assign).toHaveBeenCalledWith('http://app.test');
	});

	it('goes home only after the session was forgotten', async () => {
		const order: string[] = [];
		auth.forgetDeletedAccount.mockImplementation(() => {
			order.push('forget');
			return Promise.resolve();
		});
		assign.mockImplementation(() => {
			order.push('home');
		});

		await closeAccount();

		expect(order).toEqual(['forget', 'home']);
	});
});
