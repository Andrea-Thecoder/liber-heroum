import { describe, expect, it } from 'vitest';
import {
	BAD_EMAIL,
	BAD_USERNAME_LENGTH,
	checkEmail,
	checkIdentifier,
	checkLogin,
	checkNewPassword,
	checkPasswordChange,
	checkRegistrationData,
	MISSING_PASSWORD,
	PASSWORD_TOO_LONG,
	PASSWORD_WEAK,
	PASSWORDS_DIFFER,
	REQUIRED_FIELD,
	TOO_LONG
} from './checks.js';
import { WRONG_CREDENTIALS } from './problems.js';

const registration = {
	username: 'aragorn',
	email: 'aragorn@esempio.it',
	firstName: 'Aragorn',
	lastName: 'Elessar'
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
		{ password: 'Granpasso1!', confirm: 'Granpasso1!', expected: {} },
		{ password: `Aa1!${'a'.repeat(68)}`, confirm: `Aa1!${'a'.repeat(68)}`, expected: {} },
		{
			password: 'granpasso',
			confirm: 'granpasso',
			expected: { password: PASSWORD_WEAK }
		},
		{
			password: `Aa1!${'a'.repeat(69)}`,
			confirm: `Aa1!${'a'.repeat(69)}`,
			expected: { password: PASSWORD_TOO_LONG }
		},
		{
			password: `Aa1!${'è'.repeat(35)}`,
			confirm: `Aa1!${'è'.repeat(35)}`,
			expected: { password: PASSWORD_TOO_LONG }
		},
		{ password: '', confirm: '', expected: { password: MISSING_PASSWORD } },
		{
			password: 'Mellon-Mellon1',
			confirm: 'mellon',
			expected: { passwordConfirm: PASSWORDS_DIFFER }
		}
	])(
		'checkNewPassword_"$password"And"$confirm"_returnsExpectedErrors',
		({ password, confirm, expected }) => {
			expect(checkNewPassword(password, confirm)).toEqual(expected);
		}
	);
});

describe('checkRegistrationData', () => {
	it('checkRegistrationData_everythingValid_returnsNoErrors', () => {
		expect(checkRegistrationData(registration)).toEqual({});
	});

	it('checkRegistrationData_everythingEmpty_returnsAnErrorForEachField', () => {
		const empty = { username: '', email: '', firstName: '', lastName: '' };

		expect(checkRegistrationData(empty)).toEqual({
			username: REQUIRED_FIELD,
			email: REQUIRED_FIELD,
			firstName: REQUIRED_FIELD,
			lastName: REQUIRED_FIELD
		});
	});

	it.each(['ab', 'a'.repeat(256)])(
		'checkRegistrationData_usernameLengthOutOfRange_returnsError',
		(username) => {
			expect(checkRegistrationData({ ...registration, username })).toEqual({
				username: BAD_USERNAME_LENGTH
			});
		}
	);
});

describe('checkPasswordChange', () => {
	it('checkPasswordChange_currentMissingAndNewDifferent_returnsBothErrors', () => {
		expect(
			checkPasswordChange({ currentPassword: '', password: 'Mellon-Mellon1' }, 'mellon')
		).toEqual({
			currentPassword: MISSING_PASSWORD,
			passwordConfirm: PASSWORDS_DIFFER
		});
	});
});
