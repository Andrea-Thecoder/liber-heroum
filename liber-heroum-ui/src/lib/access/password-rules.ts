const PASSWORD_MIN = 11;
const SYMBOLS = '!@#$%^&*()_+-=[]{};\'\\:"|<>?,./`~';

interface PasswordRule {
	label: string;
	respected: (password: string) => boolean;
}

export interface PasswordRuleState {
	label: string;
	met: boolean;
}

const RULES: readonly PasswordRule[] = [
	{
		label: `Almeno ${String(PASSWORD_MIN)} caratteri`,
		respected: (password) => Array.from(password).length >= PASSWORD_MIN
	},
	{ label: 'Una lettera minuscola', respected: (password) => /[a-z]/.test(password) },
	{ label: 'Una lettera maiuscola', respected: (password) => /[A-Z]/.test(password) },
	{ label: 'Un numero', respected: (password) => /[0-9]/.test(password) },
	{
		label: 'Un simbolo, per esempio ! ? @ #',
		respected: (password) => Array.from(password).some((character) => SYMBOLS.includes(character))
	}
];

export function passwordRules(password: string): PasswordRuleState[] {
	return RULES.map(({ label, respected }) => ({ label, met: respected(password) }));
}

export function passwordMatch(password: string, passwordConfirm: string): PasswordRuleState {
	return {
		label: 'Le due password coincidono',
		met: password !== '' && password === passwordConfirm
	};
}

export function respectsPasswordRules(password: string): boolean {
	return RULES.every(({ respected }) => respected(password));
}
