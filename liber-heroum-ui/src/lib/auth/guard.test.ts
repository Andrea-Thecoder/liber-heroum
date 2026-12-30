import { beforeEach, describe, expect, it, vi } from 'vitest';

const { auth } = vi.hoisted(() => ({
	auth: { status: 'loading', init: vi.fn<() => Promise<void>>() }
}));

vi.mock('#lib/auth/auth.svelte.js', () => ({ auth }));
vi.mock('$app/paths', () => ({ resolve: (path: string) => path }));

import { requireSession } from './guard.js';

function sessionStartsAs(status: string): void {
	auth.init.mockImplementation(() => {
		auth.status = status;
		return Promise.resolve();
	});
}

describe('requireSession', () => {
	beforeEach(() => {
		auth.status = 'loading';
		auth.init.mockReset();
	});

	it('lets in who is signed in, once the session has been read', async () => {
		sessionStartsAs('authenticated');

		await expect(requireSession(new URL('https://app.test/cambia-password'))).resolves.toBe(
			undefined
		);
	});

	it.each(['anonymous', 'error', 'loading'])(
		'sends to the login, to come back to the same page, when the session is %s',
		async (status) => {
			sessionStartsAs(status);

			await expect(
				requireSession(new URL('https://app.test/cambia-password'))
			).rejects.toMatchObject({ status: 307, location: '/accedi?ritorno=%2Fcambia-password' });
		}
	);
});
