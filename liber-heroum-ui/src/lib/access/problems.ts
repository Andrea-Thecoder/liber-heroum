import { NetworkError } from '#lib/api/client.js';

export type AccessField =
	| 'identifier'
	| 'username'
	| 'email'
	| 'firstName'
	| 'lastName'
	| 'currentPassword'
	| 'password'
	| 'passwordConfirm';

export type FieldErrors = Partial<Record<AccessField, string>>;

export type AccessReason =
	| 'credentials'
	| 'email-taken'
	| 'email-rejected'
	| 'password-wrong'
	| 'password-rejected'
	| 'password-same'
	| 'link-expired'
	| 'too-soon'
	| 'too-many';

interface Problem {
	field: AccessField | null;
	message: string;
}

export const WRONG_CREDENTIALS = 'Email o password non valide.';
export const EXPIRED_LINK = 'Il link che hai cliccato è scaduto e non è più valido.';
export const SPENT_EMAIL_LINK =
	'Questo link è scaduto o è già stato usato. Se hai già confermato la tua email, accedi.';
export const NO_ANSWER = 'Qualcosa non risponde. Riprova tra poco.';

const PROBLEMS: Record<AccessReason, Problem> = {
	credentials: { field: 'identifier', message: WRONG_CREDENTIALS },
	'email-taken': { field: 'email', message: 'Email già esistente.' },
	'email-rejected': { field: 'email', message: 'Indirizzo email non valido.' },
	'password-wrong': { field: 'currentPassword', message: 'Password non valida.' },
	'password-rejected': {
		field: 'password',
		message: 'Password non valida: la nuova password non rispetta i requisiti previsti.'
	},
	'password-same': {
		field: 'password',
		message: 'La nuova password deve essere diversa da quella attuale.'
	},
	'link-expired': { field: null, message: EXPIRED_LINK },
	'too-soon': { field: null, message: 'Aspetta un minuto prima di chiederla di nuovo.' },
	'too-many': { field: null, message: 'Troppi tentativi. Riprova tra qualche minuto.' }
};

export class AccessError extends Error {
	constructor(readonly reason: AccessReason) {
		super(PROBLEMS[reason].message);
		this.name = 'AccessError';
	}
}

export function describeProblem(cause: unknown): Problem {
	if (cause instanceof AccessError) {
		return PROBLEMS[cause.reason];
	}
	return { field: null, message: cause instanceof NetworkError ? cause.message : NO_ANSWER };
}
