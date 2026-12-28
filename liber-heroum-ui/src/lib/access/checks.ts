import type { Credentials, PasswordChange, Registration } from './gateway.js';
import { WRONG_CREDENTIALS, type FieldErrors } from './problems.js';

const USERNAME_MIN = 3;
const TEXT_MAX = 255;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const REQUIRED_FIELD = 'Compilare questo campo.';
export const MISSING_PASSWORD = 'Inserisci la password.';
export const PASSWORDS_DIFFER = 'Le password non coincidono.';
export const BAD_EMAIL = 'Indirizzo email non valido.';
export const BAD_USERNAME_LENGTH = `La lunghezza dev’essere compresa tra ${String(USERNAME_MIN)} e ${String(TEXT_MAX)} caratteri.`;
export const TOO_LONG = `La lunghezza massima è ${String(TEXT_MAX)}.`;

function textProblem(value: string): string | undefined {
	if (value.trim() === '') {
		return REQUIRED_FIELD;
	}
	return value.trim().length > TEXT_MAX ? TOO_LONG : undefined;
}

function usernameProblem(value: string): string | undefined {
	const username = value.trim();
	if (username === '') {
		return REQUIRED_FIELD;
	}
	return username.length < USERNAME_MIN || username.length > TEXT_MAX
		? BAD_USERNAME_LENGTH
		: undefined;
}

function emailProblem(value: string): string | undefined {
	return textProblem(value) ?? (EMAIL.test(value.trim()) ? undefined : BAD_EMAIL);
}

function onlyProblems(problems: { [K in keyof FieldErrors]: string | undefined }): FieldErrors {
	return Object.fromEntries(
		Object.entries(problems).filter(([, message]) => message !== undefined)
	);
}

export function checkLogin({ identifier, password }: Omit<Credentials, 'remember'>): FieldErrors {
	return identifier.trim() === '' || password === '' ? { identifier: WRONG_CREDENTIALS } : {};
}

export function checkIdentifier(identifier: string): FieldErrors {
	return onlyProblems({ identifier: emailProblem(identifier) });
}

export function checkEmail(email: string): FieldErrors {
	return onlyProblems({ email: emailProblem(email) });
}

export function checkNewPassword(password: string, passwordConfirm: string): FieldErrors {
	if (password === '') {
		return { password: MISSING_PASSWORD };
	}
	return password === passwordConfirm ? {} : { passwordConfirm: PASSWORDS_DIFFER };
}

export function checkRegistration(
	registration: Registration,
	passwordConfirm: string
): FieldErrors {
	return onlyProblems({
		username: usernameProblem(registration.username),
		email: emailProblem(registration.email),
		firstName: textProblem(registration.firstName),
		lastName: textProblem(registration.lastName),
		...checkNewPassword(registration.password, passwordConfirm)
	});
}

export function checkCurrentPassword(currentPassword: string): FieldErrors {
	return currentPassword === '' ? { currentPassword: MISSING_PASSWORD } : {};
}

export function checkPasswordChange(
	change: Omit<PasswordChange, 'logoutOthers'>,
	passwordConfirm: string
): FieldErrors {
	return {
		...checkCurrentPassword(change.currentPassword),
		...checkNewPassword(change.password, passwordConfirm)
	};
}
