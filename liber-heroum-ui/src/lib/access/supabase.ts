import { isAuthError, type AuthError } from '@supabase/auth-js';
import { getAuthClient } from '#lib/auth/client.js';
import { sessionStore } from '#lib/auth/session-store.js';
import type { AccessGateway } from './gateway.js';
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
		check((await client.signOut({ scope: 'global' })).error);
	},
	async changePassword({ currentPassword, password, logoutOthers }) {
		const client = getAuthClient();
		await confirmPassword(currentPassword);
		check((await client.updateUser({ password, current_password: currentPassword })).error);
		if (logoutOthers) {
			check((await client.signOut({ scope: 'others' })).error);
		}
	},
	confirmPassword,
	async changeEmail(email) {
		if (email.toLowerCase() === (await currentEmail()).toLowerCase()) {
			throw new AccessError('email-same');
		}
		check((await getAuthClient().updateUser({ email })).error);
	},
	async resendEmailChange(email) {
		check((await getAuthClient().resend({ type: 'email_change', email })).error);
	},
	async confirmEmailChange(token) {
		const { data, error } = await getAuthClient().verifyOtp({
			type: 'email_change',
			token_hash: token
		});
		check(error);
		return data.user?.email ?? null;
	}
};
