import { beforeEach, describe, expect, it } from 'vitest';
import { SessionStore } from './session-store.js';

const KEY = 'chiave';

describe('sessionStore', () => {
	beforeEach(() => {
		localStorage.clear();
		sessionStorage.clear();
	});

	it.each([
		{ remember: true, inLocal: 'nuova', inSession: null },
		{ remember: false, inLocal: null, inSession: 'nuova' }
	])('setItem_remember$remember_usesOnlyItsStorage', ({ remember, inLocal, inSession }) => {
		const sessionStore = new SessionStore();
		localStorage.setItem(KEY, 'vecchia');
		sessionStorage.setItem(KEY, 'vecchia');

		sessionStore.rememberSession(remember);
		sessionStore.setItem(KEY, 'nuova');

		expect([localStorage.getItem(KEY), sessionStorage.getItem(KEY)]).toEqual([inLocal, inSession]);
	});

	it('setItem_renewalAfterReload_staysWhereTheSessionWas', () => {
		const sessionStore = new SessionStore();
		localStorage.setItem(KEY, 'vecchia');

		sessionStore.setItem(KEY, 'nuova');

		expect([localStorage.getItem(KEY), sessionStorage.getItem(KEY)]).toEqual(['nuova', null]);
	});

	it('removeItem_sessionSaved_forgetsItEverywhere', () => {
		const sessionStore = new SessionStore();
		localStorage.setItem(KEY, 'a');
		sessionStorage.setItem(KEY, 'b');

		sessionStore.removeItem(KEY);

		expect(sessionStore.getItem(KEY)).toBeNull();
	});
});
