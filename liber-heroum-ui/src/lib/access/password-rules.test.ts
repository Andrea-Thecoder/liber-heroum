import { describe, expect, it } from 'vitest';
import { passwordMatch, passwordRules, respectsPasswordRules } from './password-rules.js';

function missing(password: string): string[] {
	return passwordRules(password)
		.filter(({ met }) => !met)
		.map(({ label }) => label);
}

describe('passwordRules', () => {
	it.each([
		{ password: 'Granpasso1!', expected: [] },
		{ password: 'Granpass1!', expected: ['Almeno 11 caratteri'] },
		{ password: 'GRANPASSO1!', expected: ['Una lettera minuscola'] },
		{ password: 'granpasso1!', expected: ['Una lettera maiuscola'] },
		{ password: 'Granpassoo!', expected: ['Un numero'] },
		{ password: 'Granpasso 1', expected: ['Un simbolo, per esempio ! ? @ #'] },
		{ password: 'granpassò1!', expected: ['Una lettera maiuscola'] }
	])('passwordRules_"$password"_leavesOnlyTheMissingOnes', ({ password, expected }) => {
		expect(missing(password)).toEqual(expected);
	});
});

describe('passwordMatch', () => {
	it.each([
		{ password: 'Granpasso1!', confirm: 'Granpasso1!', expected: true },
		{ password: 'Granpasso1!', confirm: 'Granpasso1', expected: false },
		{ password: '', confirm: '', expected: false }
	])('passwordMatch_"$password"And"$confirm"_isMet$expected', ({ password, confirm, expected }) => {
		expect(passwordMatch(password, confirm).met).toBe(expected);
	});
});

describe('respectsPasswordRules', () => {
	it.each([
		{ password: 'Granpasso1!', expected: true },
		{ password: 'Granpasso1\\', expected: true },
		{ password: 'granpasso', expected: false }
	])('respectsPasswordRules_"$password"_returns$expected', ({ password, expected }) => {
		expect(respectsPasswordRules(password)).toBe(expected);
	});
});
