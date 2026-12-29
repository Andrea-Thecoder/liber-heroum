import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { api } = vi.hoisted(() => ({
	api: { POST: vi.fn<(...args: unknown[]) => Promise<unknown>>() }
}));

vi.mock('#lib/api/index.js', () => ({ getApi: () => api }));
vi.mock('#lib/env.js', () => ({ getEnv: () => ({ VITE_API_BASE_URL: 'http://api.test/api' }) }));

import { accountIsGone, AccountGoneError, ensureAppUser } from '#lib/api/me.js';

const DELETED_ACCOUNT = {
	error: {
		title: 'UNAUTHORIZED',
		status: 401,
		violations: [{ message: 'The account no longer exists' }]
	},
	response: { status: 401 }
};

async function freshEnsureAppUser(): Promise<() => Promise<string>> {
	vi.resetModules();
	return (await import('#lib/api/me.js')).ensureAppUser;
}

describe('app user', () => {
	beforeEach(() => {
		api.POST.mockReset();
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
	});

	it('throws the server message when the sync fails', async () => {
		api.POST.mockResolvedValue({
			error: { title: 'Down', status: 400 },
			response: { status: 400 }
		});

		await expect(ensureAppUser()).rejects.toThrow('Down (errore 400)');
	});

	it('says which status the server answered when it sends no message', async () => {
		api.POST.mockResolvedValue({ response: { status: 401 } });

		await expect(ensureAppUser()).rejects.toThrow(
			'Impossibile registrare l’utente sul server. (errore 401)'
		);
	});

	it('says nobody answers when the network fails and the server cannot be reached', async () => {
		api.POST.mockRejectedValue(new TypeError('Failed to fetch'));
		const probe = vi.fn(() => Promise.reject(new TypeError('Failed to fetch')));
		vi.stubGlobal('fetch', probe);

		await expect(ensureAppUser()).rejects.toThrow(
			'Non riesco a raggiungere il server. Riprova tra poco.'
		);
		expect(probe).toHaveBeenCalledWith('http://api.test/api', {
			mode: 'no-cors',
			cache: 'no-store'
		});
	});

	it('shows no developer hint to the user when the server is there', async () => {
		api.POST.mockRejectedValue(new TypeError('Failed to fetch'));
		vi.stubGlobal(
			'fetch',
			vi.fn(() => Promise.resolve(new Response(null)))
		);
		vi.spyOn(console, 'warn').mockImplementation(() => undefined);

		const failure = await ensureAppUser().catch((cause: unknown) => cause);

		expect(failure).toHaveProperty(
			'message',
			'Non riesco a raggiungere il server. Riprova tra poco.'
		);
	});

	it('keeps the CORS hint for developers in the console', async () => {
		api.POST.mockRejectedValue(new TypeError('Failed to fetch'));
		vi.stubGlobal(
			'fetch',
			vi.fn(() => Promise.resolve(new Response(null)))
		);
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

		await ensureAppUser().catch(() => undefined);

		expect(warn).toHaveBeenCalledWith(expect.stringContaining('app.cors.allowed-origins'));
	});

	it('says that the account does not exist any more when the server refuses it', async () => {
		api.POST.mockResolvedValue(DELETED_ACCOUNT);

		await expect(ensureAppUser()).rejects.toBeInstanceOf(AccountGoneError);
	});

	it('lets other failures through untouched', async () => {
		api.POST.mockRejectedValue(new Error('Session expired'));

		await expect(ensureAppUser()).rejects.toThrow('Session expired');
	});
});

describe('ensureAppUser', () => {
	beforeEach(() => {
		api.POST.mockReset();
	});

	it('posts to /me once however many callers ask', async () => {
		api.POST.mockResolvedValue({ data: { payload: 'id-1' } });
		const ensure = await freshEnsureAppUser();

		await Promise.all([ensure(), ensure(), ensure()]);

		expect(api.POST).toHaveBeenCalledOnce();
	});

	it('gives every caller the same id', async () => {
		api.POST.mockResolvedValue({ data: { payload: 'id-1' } });
		const ensure = await freshEnsureAppUser();

		const ids = await Promise.all([ensure(), ensure()]);

		expect(ids).toEqual(['id-1', 'id-1']);
	});

	it('tries again on the next call after a failure', async () => {
		api.POST.mockRejectedValueOnce(new Error('Session expired'));
		api.POST.mockResolvedValue({ data: { payload: 'id-2' } });
		const ensure = await freshEnsureAppUser();
		await ensure().catch(() => undefined);

		const id = await ensure();

		expect(id).toBe('id-2');
		expect(api.POST).toHaveBeenCalledTimes(2);
	});
});

describe('accountIsGone', () => {
	beforeEach(() => {
		api.POST.mockReset();
	});

	it('is true when the server says that the account no longer exists', async () => {
		api.POST.mockResolvedValue(DELETED_ACCOUNT);

		await expect(accountIsGone()).resolves.toBe(true);
	});

	it('is false when the account is there', async () => {
		api.POST.mockResolvedValue({ data: { payload: 'id-1' } });

		await expect(accountIsGone()).resolves.toBe(false);
	});

	it('is false when the server fails for another reason', async () => {
		api.POST.mockResolvedValue({ response: { status: 502 } });

		await expect(accountIsGone()).resolves.toBe(false);
	});
});
