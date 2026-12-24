import { AuthError } from '@supabase/auth-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Call = (...args: unknown[]) => Promise<{ data: unknown; error: AuthError | null }>;

const { client, rememberSession } = vi.hoisted(() => ({
	client: {
		getSession: vi.fn<Call>(),
		signInWithPassword: vi.fn<Call>(),
		signUp: vi.fn<Call>(),
		signOut: vi.fn<Call>(),
		resend: vi.fn<Call>(),
		resetPasswordForEmail: vi.fn<Call>(),
		updateUser: vi.fn<Call>(),
		verifyOtp: vi.fn<Call>()
	},
	rememberSession: vi.fn<(value: boolean) => void>()
}));

vi.mock('#lib/auth/client.js', () => ({ getAuthClient: () => client }));
vi.mock('#lib/auth/session-store.js', () => ({ sessionStore: { rememberSession } }));

import { supabaseGateway as gateway } from './supabase.js';

const registration = {
	username: 'aragorn',
	email: 'aragorn@esempio.it',
	firstName: 'Aragorn',
	lastName: 'Elessar',
	password: 'granpasso'
};
const change = { currentPassword: 'vecchia', password: 'nuova', logoutOthers: true };

function failure(code: string): { data: Record<string, never>; error: AuthError } {
	return { data: {}, error: new AuthError(code, 400, code) };
}

beforeEach(() => {
	Object.values(client).forEach((method) => {
		method.mockReset().mockResolvedValue({ data: {}, error: null });
	});
	client.getSession.mockResolvedValue({
		data: { session: { user: { email: 'aragorn@esempio.it' } } },
		error: null
	});
	rememberSession.mockReset();
});

describe('login', () => {
	const credentials = { identifier: 'aragorn@esempio.it', password: 'granpasso', remember: true };

	it('login_rightPassword_signsInRememberingTheChoice', async () => {
		await expect(gateway.login(credentials)).resolves.toBe('signed-in');

		expect(rememberSession).toHaveBeenCalledWith(true);
		expect(client.signInWithPassword).toHaveBeenCalledWith({
			email: 'aragorn@esempio.it',
			password: 'granpasso'
		});
	});

	it('login_emailNotConfirmed_saysSo', async () => {
		client.signInWithPassword.mockResolvedValue(failure('email_not_confirmed'));

		await expect(gateway.login(credentials)).resolves.toBe('email-not-verified');
	});

	it.each([
		['invalid_credentials', 'credentials'],
		['over_request_rate_limit', 'too-many']
	])('login_%s_rejectsWithItsReason', async (code, reason) => {
		client.signInWithPassword.mockResolvedValue(failure(code));

		await expect(gateway.login(credentials)).rejects.toMatchObject({ reason });
	});

	it('login_unknownProblem_keepsTheOriginalError', async () => {
		client.signInWithPassword.mockResolvedValue(failure('unexpected_failure'));

		await expect(gateway.login(credentials)).rejects.toMatchObject({ code: 'unexpected_failure' });
	});
});

describe('register', () => {
	it('register_newAddress_sendsTheProfileWithTheAccount', async () => {
		client.signUp.mockResolvedValue({ data: { user: { identities: [{}] } }, error: null });

		await gateway.register(registration);

		expect(client.signUp).toHaveBeenCalledWith({
			email: 'aragorn@esempio.it',
			password: 'granpasso',
			options: { data: { username: 'aragorn', first_name: 'Aragorn', last_name: 'Elessar' } }
		});
	});

	it('register_addressAlreadyUsed_rejects', async () => {
		client.signUp.mockResolvedValue({ data: { user: { identities: [] } }, error: null });

		await expect(gateway.register(registration)).rejects.toMatchObject({ reason: 'email-taken' });
	});
});

describe('resetPassword', () => {
	it('resetPassword_validLink_savesItAndSignsOutEveryDevice', async () => {
		await gateway.resetPassword('t1', 'nuova');

		expect(client.verifyOtp).toHaveBeenCalledWith({ type: 'recovery', token_hash: 't1' });
		expect(client.updateUser).toHaveBeenCalledWith({ password: 'nuova' });
		expect(client.signOut).toHaveBeenCalledWith({ scope: 'global' });
	});

	it('resetPassword_usedLink_rejectsAsExpired', async () => {
		client.verifyOtp.mockResolvedValue(failure('otp_expired'));

		await expect(gateway.resetPassword('t2', 'nuova')).rejects.toMatchObject({
			reason: 'link-expired'
		});
	});

	it('resetPassword_secondTryAfterWeakPassword_doesNotSpendTheLinkTwice', async () => {
		client.updateUser.mockResolvedValueOnce(failure('weak_password'));
		await expect(gateway.resetPassword('t3', 'uno')).rejects.toMatchObject({
			reason: 'password-rejected'
		});

		await gateway.resetPassword('t3', 'granpasso');

		expect(client.verifyOtp).toHaveBeenCalledOnce();
	});
});

describe('changePassword', () => {
	it('changePassword_wrongCurrentPassword_changesNothing', async () => {
		client.signInWithPassword.mockResolvedValue(failure('invalid_credentials'));

		await expect(gateway.changePassword(change)).rejects.toMatchObject({
			reason: 'password-wrong'
		});

		expect(client.updateUser).not.toHaveBeenCalled();
	});

	it('changePassword_logoutOthers_signsOutTheOtherDevices', async () => {
		await gateway.changePassword(change);

		expect(client.updateUser).toHaveBeenCalledWith({
			password: 'nuova',
			current_password: 'vecchia'
		});
		expect(client.signOut).toHaveBeenCalledWith({ scope: 'others' });
	});

	it('changePassword_keepOthers_leavesThemSignedIn', async () => {
		await gateway.changePassword({ ...change, logoutOthers: false });

		expect(client.signOut).not.toHaveBeenCalled();
	});
});

describe('changeEmail', () => {
	it('changeEmail_sameAddress_rejects', async () => {
		await expect(gateway.changeEmail('Aragorn@esempio.it')).rejects.toMatchObject({
			reason: 'email-same'
		});
	});

	it('changeEmail_usedAddress_rejects', async () => {
		client.updateUser.mockResolvedValue(failure('email_exists'));

		await expect(gateway.changeEmail('altro@esempio.it')).rejects.toMatchObject({
			reason: 'email-taken'
		});
	});
});

describe('confirmEmailChange', () => {
	it.each([
		{ data: { user: { email: 'nuova@esempio.it' } }, expected: 'nuova@esempio.it' },
		{ data: { user: null }, expected: null }
	])('confirmEmailChange_answer$data_returns$expected', async ({ data, expected }) => {
		client.verifyOtp.mockResolvedValue({ data, error: null });

		await expect(gateway.confirmEmailChange('t')).resolves.toBe(expected);
	});
});
