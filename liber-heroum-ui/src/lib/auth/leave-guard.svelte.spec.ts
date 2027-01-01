import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearAllDrafts, createDraftStore } from '#lib/book/draft.js';
import { draftFixture } from '#lib/book/test-support.js';

const { logout } = vi.hoisted(() => ({ logout: vi.fn(() => Promise.resolve()) }));

vi.mock('./auth.svelte.js', () => ({ auth: { logout } }));

import { LeaveGuard, SAVE_BEFORE_LEAVING } from './leave-guard.svelte.js';

describe('logging out', () => {
	beforeEach(async () => {
		logout.mockClear();
		await clearAllDrafts();
	});

	afterEach(async () => {
		vi.useRealTimers();
		await clearAllDrafts();
	});

	it('saves the open text first and then leaves', async () => {
		const guard = new LeaveGuard();
		const save = vi.fn(() => Promise.resolve(true));
		guard.register(save);

		await guard.logout();

		expect(save).toHaveBeenCalledTimes(1);
		expect(logout).toHaveBeenCalledTimes(1);
		expect(guard.asking).toBe(false);
	});

	it('asks instead of leaving when the open text cannot be saved', async () => {
		const guard = new LeaveGuard();
		guard.register(() => Promise.resolve(false));

		await guard.logout();

		expect(guard.asking).toBe(true);
		expect(logout).not.toHaveBeenCalled();
	});

	it('asks instead of leaving when the text of another diary is only on this device', async () => {
		const guard = new LeaveGuard();
		await createDraftStore().put(draftFixture({ diaryId: 'altro' }));

		await guard.logout();

		expect(guard.asking).toBe(true);
		expect(logout).not.toHaveBeenCalled();
	});

	it('asks when saving takes too long', async () => {
		vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
		const guard = new LeaveGuard();
		guard.register(() => new Promise(() => undefined));

		const leaving = guard.logout();
		await vi.advanceTimersByTimeAsync(SAVE_BEFORE_LEAVING);
		await leaving;

		expect(guard.asking).toBe(true);
	});

	it('leaves anyway when told to', async () => {
		const guard = new LeaveGuard();
		guard.register(() => Promise.resolve(false));
		await guard.logout();

		await guard.leave();

		expect(logout).toHaveBeenCalledTimes(1);
		expect(guard.asking).toBe(false);
	});

	it('no longer waits for a screen that was closed', async () => {
		const guard = new LeaveGuard();
		const unregister = guard.register(() => Promise.resolve(false));
		unregister();

		await guard.logout();

		expect(logout).toHaveBeenCalledTimes(1);
	});
});
