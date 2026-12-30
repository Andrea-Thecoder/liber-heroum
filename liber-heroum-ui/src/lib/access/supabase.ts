import { isAuthError, type AuthError } from '@supabase/auth-js';
import { getAuthClient } from '#lib/auth/client.js';
import { sessionStore } from '#lib/auth/session-store.js';
import type { AccessGateway, PasswordOutcome } from './gateway.js';
import { AccessError, type AccessReason } from './problems.js';

const REASONS: Record<string, AccessReason> = {
	invalid_credentials: 'credentials',
	email_exists: 'email-taken',
	user_already_exists: 'email-taken',
	email_address_invalid: 'email-rejected',
	weak_password: 'password-rejected',
	same_password: 'password-same',
	otp_expired: 'link-expired',
	over_email_send_rate_limit: 'too-soon',
	over_request_rate_limit: 'too-many'
};

let recoveredToken: string | undefined;

function translate(error: AuthError): Error {
	const reason = REASONS[error.code ?? ''];
	return reason === undefined ? error : new AccessError(reason);
}

function check(error: AuthError | null): void {
	if (error !== null) {
		throw translate(error);
	}
}

async function currentEmail(): Promise<string> {
	const { data, error } = await getAuthClient().getSession();
	check(error);
	const email = data.session?.user.email;
	if (email === undefined) {
		throw new Error('Not authenticated');
	}
	return email;
}

async function confirmPassword(password: string): Promise<void> {
	const { error } = await getAuthClient().signInWithPassword({
		email: await currentEmail(),
		password
	});
	if (isAuthError(error) && error.code === 'invalid_credentials') {
		throw new AccessError('password-wrong');
	}
	check(error);
}

async function disconnect(scope: 'global' | 'others'): Promise<PasswordOutcome> {
	const { error } = await getAuthClient().signOut({ scope });
	return error === null ? 'changed' : 'changed-devices-connected';
}

export const supabaseGateway: AccessGateway = {
	async login({ identifier, password, remember }) {
		sessionStore.rememberSession(remember);
		const { error } = await getAuthClient().signInWithPassword({ email: identifier, password });
		if (error?.code === 'email_not_confirmed') {
			return 'email-not-verified';
		}
		check(error);
		return 'signed-in';
	},
	async register({ username, email, firstName, lastName, password }) {
		const { data, error } = await getAuthClient().signUp({
			email,
			password,
			options: { data: { username, first_name: firstName, last_name: lastName } }
		});
		check(error);
		if (data.user?.identities?.length === 0) {
			throw new AccessError('email-taken');
		}
	},
	async resendVerification(email) {
		check((await getAuthClient().resend({ type: 'signup', email })).error);
	},
	async verifyEmail(token) {
		check((await getAuthClient().verifyOtp({ type: 'email', token_hash: token })).error);
	},
	async requestPasswordReset(email) {
		check((await getAuthClient().resetPasswordForEmail(email)).error);
	},
	async resetPassword(token, password) {
		const client = getAuthClient();
		if (recoveredToken !== token) {
			check((await client.verifyOtp({ type: 'recovery', token_hash: token })).error);
			recoveredToken = token;
		}
		check((await client.updateUser({ password })).error);
		recoveredToken = undefined;
		return disconnect('global');
	},
	async changePassword({ currentPassword, password, logoutOthers }) {
		const client = getAuthClient();
		await confirmPassword(currentPassword);
		check((await client.updateUser({ password, current_password: currentPassword })).error);
		return logoutOthers ? disconnect('others') : 'changed';
	},
	confirmPassword
};
