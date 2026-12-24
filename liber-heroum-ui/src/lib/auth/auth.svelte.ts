import { isAuthRetryableFetchError, type Session, type User } from '@supabase/auth-js';
import { goto } from '$app/navigation';
import { resolve } from '$app/paths';
import { NetworkError } from '#lib/api/client.js';
import { getAuthClient, SESSION_KEY } from '#lib/auth/client.js';
import { lastLoginSeconds } from '#lib/auth/login-time.js';
import { openFresh } from '#lib/auth/navigation.js';
import { confirmPath, loginPath } from '#lib/auth/return-path.js';
import { extractRoles, type AppRole } from '#lib/auth/roles.js';
import { sessionStore } from '#lib/auth/session-store.js';
import { clearAllDrafts } from '#lib/book/draft.js';

export interface AuthUser {
	sub: string;
	email: string | null;
	pendingEmail: string | null;
	name: string | null;
	nickname: string | null;
	roles: AppRole[];
}

export type AuthStatus = 'loading' | 'anonymous' | 'authenticated' | 'error';

const RECENT_LOGIN_SECONDS = 300;

function text(value: unknown): string | null {
	return typeof value === 'string' && value !== '' ? value : null;
}

function rolesOf(user: User): AppRole[] {
	const assigned: unknown = user.app_metadata['roles'];
	const names = Array.isArray(assigned) ? assigned.filter((role) => typeof role === 'string') : [];
	return [...new Set(extractRoles(['user', ...names]))];
}

function toAuthUser(user: User): AuthUser {
	const fullName = [text(user.user_metadata['first_name']), text(user.user_metadata['last_name'])]
		.filter((part) => part !== null)
		.join(' ');
	return {
		sub: user.id,
		email: text(user.email),
		pendingEmail: text(user.new_email),
		name: text(fullName),
		nickname: text(user.user_metadata['username']),
		roles: rolesOf(user)
	};
}

export class AuthState {
	status = $state<AuthStatus>('loading');
	user = $state<AuthUser | null>(null);
	error = $state<string | null>(null);

	private accessToken: string | undefined;
	private initPromise: Promise<void> | undefined;

	init(): Promise<void> {
		this.initPromise ??= this.doInit();
		return this.initPromise;
	}

	async login(returnTo: string = window.location.href): Promise<void> {
		await this.open(loginPath(returnTo, window.location.origin));
	}

	async register(): Promise<void> {
		await goto(resolve('/registrati'));
	}

	recentlyAuthenticated(maxAgeSeconds: number = RECENT_LOGIN_SECONDS): boolean {
		const loginTime = this.accessToken === undefined ? null : lastLoginSeconds(this.accessToken);
		return loginTime !== null && Date.now() / 1000 - loginTime <= maxAgeSeconds;
	}

	async reauthenticate(returnTo: string): Promise<void> {
		await this.open(confirmPath(returnTo, window.location.origin));
	}

	async forgetDeletedAccount(): Promise<void> {
		await clearAllDrafts();
		await this.endSession();
	}

	async logout(options: { keepDrafts?: boolean } = {}): Promise<void> {
		if (options.keepDrafts !== true) {
			await clearAllDrafts();
		}
		await this.endSession();
		openFresh(resolve('/'));
	}

	async getToken(): Promise<string> {
		await this.init();
		const { data, error } = await getAuthClient().getSession();
		if (data.session !== null) {
			return data.session.access_token;
		}
		if (isAuthRetryableFetchError(error)) {
			throw new NetworkError(error);
		}
		this.applyAnonymous();
		openFresh(loginPath(window.location.href, window.location.origin));
		throw new Error('Session expired');
	}

	async refreshUser(): Promise<void> {
		await this.init();
		const { data, error } = await getAuthClient().refreshSession();
		if (error !== null) {
			throw error;
		}
		this.apply(data.session);
	}

	private async doInit(): Promise<void> {
		try {
			const client = getAuthClient();
			const { data, error } = await client.getSession();
			if (isAuthRetryableFetchError(error)) {
				this.fail(error);
				return;
			}
			this.apply(data.session);
			client.onAuthStateChange((_event, session) => {
				this.apply(session);
			});
		} catch (cause) {
			this.fail(cause);
		}
	}

	private async endSession(): Promise<void> {
		try {
			const { error } = await getAuthClient().signOut({ scope: 'local' });
			if (error !== null) {
				console.warn('Uscita non confermata dal servizio di accesso:', error.message);
			}
		} finally {
			sessionStore.removeItem(SESSION_KEY);
			this.applyAnonymous();
		}
	}

	private async open(path: string): Promise<void> {
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- il percorso è già passato da resolve
		await goto(path);
	}

	private apply(session: Session | null): void {
		if (session === null) {
			this.applyAnonymous();
			return;
		}
		this.accessToken = session.access_token;
		this.user = toAuthUser(session.user);
		this.status = 'authenticated';
	}

	private applyAnonymous(): void {
		this.accessToken = undefined;
		this.user = null;
		this.status = 'anonymous';
	}

	private fail(cause: unknown): void {
		this.status = 'error';
		this.error = cause instanceof Error ? cause.message : 'Login service not available';
	}
}

export const auth = new AuthState();
