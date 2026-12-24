import { beforeEach, describe, expect, it, vi } from 'vitest';

const { auth, access, goto, sync } = vi.hoisted(() => ({
	auth: {
		user: { email: 'old@e.it', pendingEmail: null as string | null },
		refreshUser: vi.fn<() => Promise<void>>()
	},
	access: { resendEmailChange: vi.fn<(email: string) => Promise<void>>() },
	goto: vi.fn<(path: string) => Promise<void>>(),
	sync: vi.fn<() => Promise<string>>()
}));

vi.mock('$app/navigation', () => ({ goto }));
vi.mock('$app/paths', () => ({ resolve: (path: string) => path }));
vi.mock('#lib/access/gateway.js', () => ({ access }));
vi.mock('#lib/auth/auth.svelte.js', () => ({ auth }));
vi.mock('#lib/api/me.js', () => ({ syncAppUser: sync }));

import { AccessError } from '#lib/access/problems.js';
import { finishEmailChange, resendEmailChange, startEmailChange } from '#lib/profile/email.js';

function confirmOnRefresh(): void {
	auth.refreshUser.mockImplementation(() => {
		auth.user = { email: 'new@e.it', pendingEmail: null };
		return Promise.resolve();
	});
}

beforeEach(() => {
	auth.user = { email: 'old@e.it', pendingEmail: 'new@e.it' };
	auth.refreshUser.mockReset().mockResolvedValue();
	access.resendEmailChange.mockReset().mockResolvedValue();
	goto.mockReset().mockResolvedValue();
	sync.mockReset().mockResolvedValue('id');
});

describe('startEmailChange', () => {
	it('opens our page for the new address', async () => {
		await startEmailChange();

		expect(goto).toHaveBeenCalledWith('/cambia-email');
	});
});

describe('finishEmailChange', () => {
	it('does nothing when no change is waiting', async () => {
		auth.user = { email: 'old@e.it', pendingEmail: null };

		expect(await finishEmailChange('old@e.it')).toEqual({ status: 'none' });
		expect(auth.refreshUser).not.toHaveBeenCalled();
	});

	it('does nothing while the links have not been opened', async () => {
		expect(await finishEmailChange('old@e.it')).toEqual({ status: 'none' });
		expect(sync).not.toHaveBeenCalled();
	});

	it('updates the service when the new address was confirmed', async () => {
		confirmOnRefresh();

		expect(await finishEmailChange('old@e.it')).toEqual({ status: 'changed', email: 'new@e.it' });
		expect(sync).toHaveBeenCalledOnce();
	});

	it('leaves everything as it is when the session cannot be renewed', async () => {
		auth.refreshUser.mockRejectedValue(new Error('x'));

		expect(await finishEmailChange('old@e.it')).toEqual({ status: 'none' });
	});

	it('says so when the service does not follow, without losing the change', async () => {
		confirmOnRefresh();
		sync.mockRejectedValue(new Error('down'));

		expect(await finishEmailChange('old@e.it')).toMatchObject({
			status: 'failed',
			message: expect.stringContaining('prossimo accesso') as string
		});
	});
});

describe('resendEmailChange', () => {
	it('writes again about the address that is waiting', async () => {
		expect(await resendEmailChange()).toBe('sent');
		expect(access.resendEmailChange).toHaveBeenCalledWith('new@e.it');
	});

	it('tells that no change is waiting any more', async () => {
		confirmOnRefresh();

		expect(await resendEmailChange()).toBe('nothing-pending');
	});

	it.each([
		{ cause: new AccessError('too-soon'), expected: 'too-soon' },
		{ cause: new TypeError('network'), expected: 'failed' }
	])('returns $expected after $cause.name', async ({ cause, expected }) => {
		access.resendEmailChange.mockRejectedValue(cause);

		expect(await resendEmailChange()).toBe(expected);
	});
});
