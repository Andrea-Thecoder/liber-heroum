import { describe, expect, it } from 'vitest';
import {
	DEFAULT_MAX_BACKGROUND_CHARS,
	DEFAULT_PLAN_LIMITS,
	parseEnv,
	parseMaxBackgroundChars,
	parsePlanLimits,
	parsePrivacyContact,
	parseThemeCookieDomain
} from '#lib/env.js';

const valid = {
	VITE_SUPABASE_URL: 'https://project.supabase.co',
	VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_key',
	VITE_API_BASE_URL: 'http://localhost:8080/api/v1/liber-heroum-api'
};

describe('parseEnv', () => {
	it('accepts a complete configuration', () => {
		expect(parseEnv(valid)).toEqual(valid);
	});

	it('rejects a missing variable with a readable message', () => {
		const incomplete: Record<string, string> = { ...valid };
		delete incomplete['VITE_API_BASE_URL'];
		expect(() => parseEnv(incomplete)).toThrow(/VITE_API_BASE_URL/);
	});

	it('rejects an invalid url', () => {
		expect(() => parseEnv({ ...valid, VITE_SUPABASE_URL: 'not-a-url' })).toThrow(
			/VITE_SUPABASE_URL/
		);
	});
});

describe('parseEnv with the wrong key', () => {
	it('rejects a secret key, which must never reach the browser', () => {
		const source = { ...valid, VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_key' };

		expect(() => parseEnv(source)).toThrow(/VITE_SUPABASE_PUBLISHABLE_KEY/);
	});
});

describe('parseThemeCookieDomain', () => {
	it('returns the domain when it is set', () => {
		expect(parseThemeCookieDomain('example.com')).toBe('example.com');
		expect(parseThemeCookieDomain('  .example.com ')).toBe('.example.com');
	});

	it('returns nothing when it is missing or empty', () => {
		expect(parseThemeCookieDomain(undefined)).toBeUndefined();
		expect(parseThemeCookieDomain('')).toBeUndefined();
		expect(parseThemeCookieDomain('   ')).toBeUndefined();
	});
});

describe('parsePrivacyContact', () => {
	it('returns the controller name and email when both are set', () => {
		expect(
			parsePrivacyContact({
				VITE_PRIVACY_CONTROLLER_NAME: ' Andrea ',
				VITE_PRIVACY_CONTACT_EMAIL: 'privacy@example.com'
			})
		).toEqual({ name: 'Andrea', email: 'privacy@example.com' });
	});

	it('returns nothing when one of them is missing, empty or not an email', () => {
		expect(parsePrivacyContact({})).toBeUndefined();
		expect(parsePrivacyContact({ VITE_PRIVACY_CONTROLLER_NAME: 'Andrea' })).toBeUndefined();
		expect(
			parsePrivacyContact({
				VITE_PRIVACY_CONTROLLER_NAME: '  ',
				VITE_PRIVACY_CONTACT_EMAIL: 'privacy@example.com'
			})
		).toBeUndefined();
		expect(
			parsePrivacyContact({
				VITE_PRIVACY_CONTROLLER_NAME: 'Andrea',
				VITE_PRIVACY_CONTACT_EMAIL: 'not-an-email'
			})
		).toBeUndefined();
	});
});

describe('parsePlanLimits', () => {
	it('reads every limit of the plans from the variables', () => {
		expect(
			parsePlanLimits({
				VITE_FREE_MAX_CHARACTERS: '5',
				VITE_FREE_MAX_DIARIES_PER_CHARACTER: 6,
				VITE_FREE_MAX_SHEETS_PER_CHARACTER: '2',
				VITE_PREMIUM_MAX_SHEETS_PER_CHARACTER: '20',
				VITE_FREE_STORAGE: ' 200 MB ',
				VITE_PREMIUM_STORAGE: '10 GB'
			})
		).toEqual({
			freeMaxCharacters: 5,
			freeMaxDiaries: 6,
			freeMaxSheets: 2,
			premiumMaxSheets: 20,
			freeStorage: '200 MB',
			premiumStorage: '10 GB'
		});
	});

	it('uses the defaults when the variables are missing', () => {
		expect(parsePlanLimits({})).toEqual(DEFAULT_PLAN_LIMITS);
	});

	it.each(['', 'molti', '0', '-1', '2.5'])(
		'falls back to the default for the limit "%s"',
		(value) => {
			expect(parsePlanLimits({ VITE_FREE_MAX_CHARACTERS: value }).freeMaxCharacters).toBe(
				DEFAULT_PLAN_LIMITS.freeMaxCharacters
			);
		}
	);

	it('falls back to the default for an empty storage', () => {
		expect(parsePlanLimits({ VITE_FREE_STORAGE: '   ' }).freeStorage).toBe(
			DEFAULT_PLAN_LIMITS.freeStorage
		);
	});
});

describe('parseMaxBackgroundChars', () => {
	it('reads the limit from the variable, as text or as a number', () => {
		expect(parseMaxBackgroundChars('20000')).toBe(20000);
		expect(parseMaxBackgroundChars(8000)).toBe(8000);
	});

	it.each([undefined, '', 'tanti', '0', '2.5', '-4'])(
		'falls back to the default when the value is %s',
		(value) => {
			expect(parseMaxBackgroundChars(value)).toBe(DEFAULT_MAX_BACKGROUND_CHARS);
		}
	);
});
