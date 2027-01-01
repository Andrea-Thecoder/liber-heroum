import { describe, expect, it } from 'vitest';
import { parseEnv, parsePrivacyContact } from '#lib/env.js';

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
