import { describe, expect, it } from 'vitest';
import {
	BAD_EMAIL,
	BAD_USERNAME_LENGTH,
	checkEmail,
	checkIdentifier,
	checkLogin,
	checkNewPassword,
	checkPasswordChange,
	checkRegistration,
	MISSING_PASSWORD,
	PASSWORDS_DIFFER,
	REQUIRED_FIELD,
	TOO_LONG
} from './checks.js';
import { WRONG_CREDENTIALS } from './problems.js';

const registration = {
	username: 'aragorn',
	email: 'aragorn@esempio.it',
	firstName: 'Aragorn',
	lastName: 'Elessar',
	password: 'granpasso'
};

describe('checkLogin', () => {
	it('checkLogin_bothFilled_returnsNoErrors', () => {
		expect(checkLogin({ identifier: 'aragorn', password: 'granpasso' })).toEqual({});
	});

	it.each([
		{ identifier: ' ', password: 'granpasso' },
		{ identifier: 'aragorn', password: '' }
	])('checkLogin_somethingMissing_returnsTheSameErrorOfWrongCredentials', (credentials) => {
		expect(checkLogin(credentials)).toEqual({ identifier: WRONG_CREDENTIALS });
	});
});

describe('checkIdentifier', () => {
	it.each([
		{ identifier: '  ', expected: { identifier: REQUIRED_FIELD } },
		{ identifier: 'aragorn', expected: { identifier: BAD_EMAIL } },
		{ identifier: 'aragorn@esempio.it', expected: {} }
	])('checkIdentifier_"$identifier"_returnsExpectedErrors', ({ identifier, expected }) => {
		expect(checkIdentifier(identifier)).toEqual(expected);
	});
});

describe('checkEmail', () => {
	it.each([
		{ email: 'aragorn@esempio.it', expected: {} },
		{ email: ' aragorn@esempio.it ', expected: {} },
		{ email: '', expected: { email: REQUIRED_FIELD } },
		{ email: 'aragorn', expected: { email: BAD_EMAIL } },
		{ email: `${'a'.repeat(250)}@esempio.it`, expected: { email: TOO_LONG } }
	])('checkEmail_$email_returnsExpectedErrors', ({ email, expected }) => {
		expect(checkEmail(email)).toEqual(expected);
	});
});

describe('checkNewPassword', () => {
	it.each([
		{ password: 'uno', confirm: 'uno', expected: {} },
		{ password: '', confirm: '', expected: { password: MISSING_PASSWORD } },
		{ password: 'uno', confirm: 'due', expected: { passwordConfirm: PASSWORDS_DIFFER } }
	])(
		'checkNewPassword_"$password"And"$confirm"_returnsExpectedErrors',
		({ password, confirm, expected }) => {
			expect(checkNewPassword(password, confirm)).toEqual(expected);
		}
	);
});

describe('checkRegistration', () => {
	it('checkRegistration_everythingValid_returnsNoErrors', () => {
		expect(checkRegistration(registration, 'granpasso')).toEqual({});
	});

	it('checkRegistration_everythingEmpty_returnsAnErrorForEachField', () => {
		const empty = { username: '', email: '', firstName: '', lastName: '', password: '' };

		expect(checkRegistration(empty, '')).toEqual({
			username: REQUIRED_FIELD,
			email: REQUIRED_FIELD,
			firstName: REQUIRED_FIELD,
			lastName: REQUIRED_FIELD,
			password: MISSING_PASSWORD
		});
	});

	it.each(['ab', 'a'.repeat(256)])(
		'checkRegistration_usernameLengthOutOfRange_returnsError',
		(username) => {
			expect(checkRegistration({ ...registration, username }, 'granpasso')).toEqual({
				username: BAD_USERNAME_LENGTH
			});
		}
	);
});

describe('checkPasswordChange', () => {
	it('checkPasswordChange_currentMissingAndNewDifferent_returnsBothErrors', () => {
		expect(checkPasswordChange({ currentPassword: '', password: 'uno' }, 'due')).toEqual({
			currentPassword: MISSING_PASSWORD,
			passwordConfirm: PASSWORDS_DIFFER
		});
	});
});
