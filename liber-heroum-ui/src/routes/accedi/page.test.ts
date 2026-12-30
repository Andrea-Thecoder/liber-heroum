import { beforeEach, describe, expect, it, vi } from 'vitest';

const { auth } = vi.hoisted(() => ({
	auth: { status: 'loading', init: vi.fn<() => Promise<void>>() }
}));

vi.mock('#lib/auth/auth.svelte.js', () => ({ auth }));
vi.mock('$app/paths', () => ({ resolve: (path: string) => path.replace('/(app)', '') }));

import { load } from './+page.js';

function open(address: string, status: string): Promise<unknown> {
	auth.init.mockImplementation(() => {
		auth.status = status;
		return Promise.resolve();
	});
	return (load as unknown as (event: unknown) => Promise<unknown>)({
		url: new URL(address, 'https://app.test')
	});
}

describe('login page load', () => {
	beforeEach(() => {
		auth.status = 'loading';
		auth.init.mockReset();
	});

	it('sends who is already signed in to the page asked for', async () => {
		await expect(open('/accedi?ritorno=%2Fdiaries%2Fd1', 'authenticated')).rejects.toMatchObject({
			status: 307,
			location: '/diaries/d1'
		});
	});

	it('stays on the login for who is not signed in', async () => {
		await expect(open('/accedi', 'anonymous')).resolves.toBeUndefined();
	});
});
