import type { Credentials, PasswordChange, RegistrationData } from './gateway.js';
import { respectsPasswordRules } from './password-rules.js';
import { WRONG_CREDENTIALS, type FieldErrors } from './problems.js';

const USERNAME_MIN = 3;
const TEXT_MAX = 255;
const PASSWORD_MAX_BYTES = 72;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const REQUIRED_FIELD = 'Compilare questo campo.';
export const MISSING_PASSWORD = 'Inserisci la password.';
export const PASSWORD_WEAK = 'La password non rispetta ancora tutte le regole.';
export const PASSWORD_TOO_LONG = 'La password è troppo lunga: scegline una più corta.';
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

function newPasswordProblem(password: string): string | undefined {
	if (password === '') {
		return MISSING_PASSWORD;
	}
	if (!respectsPasswordRules(password)) {
		return PASSWORD_WEAK;
	}
	return new TextEncoder().encode(password).length > PASSWORD_MAX_BYTES
		? PASSWORD_TOO_LONG
		: undefined;
}

export function checkNewPassword(password: string, passwordConfirm: string): FieldErrors {
	const problem = newPasswordProblem(password);
	if (problem !== undefined) {
		return { password: problem };
	}
	return password === passwordConfirm ? {} : { passwordConfirm: PASSWORDS_DIFFER };
}

export function checkRegistrationData(data: RegistrationData): FieldErrors {
	return onlyProblems({
		username: usernameProblem(data.username),
		email: emailProblem(data.email),
		firstName: textProblem(data.firstName),
		lastName: textProblem(data.lastName)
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
