import { describe, expect, it } from 'vitest';
import { linkToken, loginNotice } from './links.js';

describe('loginNotice', () => {
	it.each([
		{
			query: '?avviso=email-inviata',
			expected: 'Riceverai a breve un’email con maggiori istruzioni.'
		},
		{ query: '?avviso=password-cambiata', expected: 'La tua password è stata aggiornata.' },
		{
			query: '?avviso=password-cambiata-dispositivi',
			expected:
				'La tua password è stata aggiornata, ma non è stato possibile scollegare gli altri dispositivi.'
		},
		{ query: '?avviso=testo-di-un-altro', expected: null },
		{ query: '', expected: null }
	])('loginNotice_"$query"_returnsOnlyKnownMessages', ({ query, expected }) => {
		expect(loginNotice(new URL(`http://localhost/accedi${query}`))).toBe(expected);
	});
});

describe('linkToken', () => {
	it.each([
		{ hash: '#token=abc', expected: 'abc' },
		{ hash: '?token=abc', expected: '' },
		{ hash: '', expected: '' }
	])('linkToken_"$hash"_readsOnlyTheFragment', ({ hash, expected }) => {
		expect(linkToken(new URL(`http://localhost/nuova-password${hash}`))).toBe(expected);
	});
});
