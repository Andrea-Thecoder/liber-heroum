import { describe, expect, it, vi } from 'vitest';

vi.mock('$app/paths', () => ({ resolve: (path: string) => path.replace('/(app)', '') }));

import { loginPath, returnPath } from './return-path.js';

const ORIGIN = 'https://app.test';

function pageWith(ritorno: string): URL {
	return new URL(`/accedi?${new URLSearchParams({ ritorno }).toString()}`, ORIGIN);
}

describe('returnPath', () => {
	it('returnPath_pathOfTheApp_keepsItWithItsQuery', () => {
		expect(returnPath(pageWith('/diaries/d1?vista=2#p3'))).toBe('/diaries/d1?vista=2#p3');
	});

	it.each(['https://evil.test/x', '//evil.test/x', '/\\evil.test', 'javascript:alert(1)'])(
		'returnPath_%s_goesToTheCharacters',
		(ritorno) => {
			expect(returnPath(pageWith(ritorno))).toBe('/characters');
		}
	);

	it('returnPath_nothingAsked_goesToTheCharacters', () => {
		expect(returnPath(new URL('/accedi', ORIGIN))).toBe('/characters');
	});
});

describe('loginPath', () => {
	it('loginPath_pageOfTheApp_canBeReadBack', () => {
		const path = loginPath(`${ORIGIN}/diaries/d1?vista=2`, ORIGIN);

		expect(returnPath(new URL(path, ORIGIN))).toBe('/diaries/d1?vista=2');
	});

	it('loginPath_otherSite_isDropped', () => {
		expect(loginPath('https://evil.test/x', ORIGIN)).toBe('/accedi');
	});
});
