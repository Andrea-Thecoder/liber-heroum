import { AuthError, AuthRetryableFetchError, type Session } from '@supabase/auth-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

interface Answer {
	data: { session: Session | null };
	error: AuthError | null;
}

type Listener = (event: string, session: Session | null) => void;

const { client, clearAllDrafts, goto, openFresh, removeItem } = vi.hoisted(() => ({
	client: {
		getSession: vi.fn<() => Promise<Answer>>(),
		refreshSession: vi.fn<() => Promise<Answer>>(),
		signOut: vi.fn<(options: { scope: string }) => Promise<{ error: AuthError | null }>>(),
		onAuthStateChange: vi.fn<(listener: Listener) => void>()
	},
	clearAllDrafts: vi.fn<() => Promise<void>>(),
	goto: vi.fn<(path: string) => Promise<void>>(),
	openFresh: vi.fn<(path: string) => void>(),
	removeItem: vi.fn<(key: string) => void>()
}));

vi.mock('$app/navigation', () => ({ goto }));
vi.mock('#lib/auth/client.js', () => ({ getAuthClient: () => client, SESSION_KEY: 'key' }));
vi.mock('#lib/auth/navigation.js', () => ({ openFresh }));
vi.mock('#lib/auth/session-store.js', () => ({ sessionStore: { removeItem } }));
vi.mock('#lib/book/draft.js', () => ({ clearAllDrafts }));

import { NetworkError } from '#lib/api/client.js';
import { AuthState } from './auth.svelte.js';

function tokenWith(claims: object): string {
	return `header.${btoa(JSON.stringify(claims))}.signature`;
}

function session(user: object = {}, token = 'token'): Session {
	return {
		access_token: token,
		refresh_token: 'refresh',
		token_type: 'bearer',
		expires_in: 3600,
		user: {
			id: 'u1',
			aud: 'authenticated',
			created_at: '2026-12-23T00:00:00Z',
			email: 'a@b.it',
			app_metadata: {},
			user_metadata: {},
			...user
		}
	};
}

function answer(value: Session | null, error: AuthError | null = null): Answer {
	return { data: { session: value }, error };
}

beforeEach(() => {
	client.getSession.mockReset().mockResolvedValue(answer(session()));
	client.refreshSession.mockReset().mockResolvedValue(answer(session()));
	client.signOut.mockReset().mockResolvedValue({ error: null });
	client.onAuthStateChange.mockReset();
	clearAllDrafts.mockReset().mockResolvedValue();
	goto.mockReset().mockResolvedValue();
	openFresh.mockReset();
	removeItem.mockReset();
});

describe('auth startup', () => {
	it('is anonymous when the browser has no session', async () => {
		client.getSession.mockResolvedValue(answer(null));
		const auth = new AuthState();

		await auth.init();

		expect(auth.status).toBe('anonymous');
		expect(auth.user).toBeNull();
	});

	it('is authenticated, with the user, when the browser has a session', async () => {
		client.getSession.mockResolvedValue(
			answer(
				session({
					new_email: 'n@b.it',
					app_metadata: { roles: ['admin', 'unknown', 1] },
					user_metadata: { username: 'alira', first_name: 'Alira', last_name: 'Venn' }
				})
			)
		);
		const auth = new AuthState();

		await auth.init();

		expect(auth.status).toBe('authenticated');
		expect(auth.user).toEqual({
			sub: 'u1',
			email: 'a@b.it',
			pendingEmail: 'n@b.it',
			name: 'Alira Venn',
			nickname: 'alira',
			roles: ['user', 'admin']
		});
	});

	it('takes no role from the data the user can change', async () => {
		client.getSession.mockResolvedValue(answer(session({ user_metadata: { roles: ['admin'] } })));
		const auth = new AuthState();

		await auth.init();

		expect(auth.user).toMatchObject({ roles: ['user'], name: null, nickname: null });
	});

	it('reports an error when the login service cannot be reached', async () => {
		client.getSession.mockResolvedValue(answer(null, new AuthRetryableFetchError('offline', 0)));
		const auth = new AuthState();

		await auth.init();

		expect(auth.status).toBe('error');
		expect(auth.error).toBe('offline');
	});

	it('starts only once however many callers ask', async () => {
		const auth = new AuthState();

		await Promise.all([auth.init(), auth.init(), auth.init()]);

		expect(client.getSession).toHaveBeenCalledTimes(1);
	});

	it('follows a sign out made in another tab', async () => {
		const auth = new AuthState();
		await auth.init();

		client.onAuthStateChange.mock.calls[0]?.[0]('SIGNED_OUT', null);

		expect(auth.status).toBe('anonymous');
	});
});

describe('recent login', () => {
	const now = 1_800_000_000;

	beforeEach(() => {
		vi.useFakeTimers();
		vi.setSystemTime(now * 1000);
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it.each([
		{ amr: [{ method: 'password', timestamp: now - 120 }], expected: true },
		{ amr: [{ method: 'password', timestamp: now - 900 }], expected: false },
		{
			amr: [
				{ method: 'token_refresh', timestamp: now },
				{ method: 'password', timestamp: now - 900 }
			],
			expected: false
		},
		{ amr: [], expected: false },
		{ amr: undefined, expected: false }
	])('is $expected for the logins $amr', async ({ amr, expected }) => {
		client.getSession.mockResolvedValue(answer(session({}, tokenWith({ amr }))));
		const auth = new AuthState();

		await auth.init();

		expect(auth.recentlyAuthenticated()).toBe(expected);
	});

	it('asks for the password again and then comes back', async () => {
		await new AuthState().reauthenticate(`${window.location.origin}/profile`);

		expect(goto).toHaveBeenCalledWith('/conferma-password?ritorno=%2Fprofile');
	});
});

describe('login and registration', () => {
	it('opens our login page, remembering where to go back', async () => {
		await new AuthState().login(`${window.location.origin}/characters`);

		expect(goto).toHaveBeenCalledWith('/accedi?ritorno=%2Fcharacters');
	});

	it('opens our registration page', async () => {
		await new AuthState().register();

		expect(goto).toHaveBeenCalledWith('/registrati');
	});
});

describe('account closing', () => {
	it('forgets the drafts and the session of the deleted account, without leaving the page', async () => {
		const auth = new AuthState();
		await auth.init();

		await auth.forgetDeletedAccount();

		expect(clearAllDrafts).toHaveBeenCalledOnce();
		expect(removeItem).toHaveBeenCalledWith('key');
		expect(auth.status).toBe('anonymous');
		expect(openFresh).not.toHaveBeenCalled();
	});
});

describe('auth logout', () => {
	it('ends the session of this device, forgets the drafts and goes back to the home', async () => {
		await new AuthState().logout();

		expect(clearAllDrafts).toHaveBeenCalledOnce();
		expect(client.signOut).toHaveBeenCalledWith({ scope: 'local' });
		expect(openFresh).toHaveBeenCalledWith('/');
	});

	it('can keep the unsaved drafts when the sign out is not the choice of the user', async () => {
		await new AuthState().logout({ keepDrafts: true });

		expect(clearAllDrafts).not.toHaveBeenCalled();
		expect(openFresh).toHaveBeenCalledWith('/');
	});

	it('forgets the session in the browser even when the service does not answer', async () => {
		vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		client.signOut.mockResolvedValue({ error: new AuthRetryableFetchError('offline', 0) });
		const auth = new AuthState();
		await auth.init();

		await auth.logout();

		expect(removeItem).toHaveBeenCalledWith('key');
		expect(auth.status).toBe('anonymous');
	});
});

describe('auth token', () => {
	it('returns the token of the session', async () => {
		client.getSession.mockResolvedValue(answer(session({}, 'fresh-token')));

		await expect(new AuthState().getToken()).resolves.toBe('fresh-token');
	});

	it('becomes anonymous and opens the login of this page when the session is over', async () => {
		const auth = new AuthState();
		await auth.init();
		client.getSession.mockResolvedValue(answer(null));

		await expect(auth.getToken()).rejects.toThrow('Session expired');

		expect(auth.status).toBe('anonymous');
		expect(openFresh.mock.calls[0]?.[0]).toMatch(/^\/accedi\?ritorno=/);
	});

	it('keeps the user in when only the network is missing', async () => {
		const auth = new AuthState();
		await auth.init();
		client.getSession.mockResolvedValue(answer(null, new AuthRetryableFetchError('offline', 0)));

		await expect(auth.getToken()).rejects.toBeInstanceOf(NetworkError);

		expect(auth.status).toBe('authenticated');
		expect(openFresh).not.toHaveBeenCalled();
	});
});

describe('user refresh', () => {
	it('applies the email of the new session', async () => {
		client.refreshSession.mockResolvedValue(answer(session({ email: 'new@b.it' })));
		const auth = new AuthState();
		await auth.init();

		await auth.refreshUser();

		expect(auth.user?.email).toBe('new@b.it');
	});

	it('rejects when the session cannot be renewed', async () => {
		client.refreshSession.mockResolvedValue(answer(null, new AuthError('gone')));

		await expect(new AuthState().refreshUser()).rejects.toThrow('gone');
	});
});
