import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { contentSecurityPolicy, headersFile, siteOrigins } from './security-headers.js';

const origins = {
	api: 'https://api.test',
	auth: 'https://auth.test',
	storage: 'https://files.test'
};

function directive(policy: string, name: string): string[] {
	const found = policy.split('; ').find((entry) => entry.startsWith(`${name} `)) ?? '';
	return found.split(' ').slice(1);
}

describe('siteOrigins', () => {
	it('keeps only the origin of each address', () => {
		const result = siteOrigins({
			VITE_API_BASE_URL: 'https://api.test/api/v1',
			VITE_SUPABASE_URL: 'https://auth.test/',
			VITE_STORAGE_URL: 'https://files.test/bucket'
		});

		expect(result).toEqual(origins);
	});

	it('leaves the storage out when it is not set', () => {
		const result = siteOrigins({
			VITE_API_BASE_URL: 'https://api.test/api/v1',
			VITE_SUPABASE_URL: 'https://auth.test'
		});

		expect(result.storage).toBeUndefined();
	});
});

describe('contentSecurityPolicy', () => {
	it('allows the inline scripts of the page by their hash only', () => {
		const hash = createHash('sha256').update('start()').digest('base64');

		const policy = contentSecurityPolicy('<body><script>start()</script></body>', origins);

		expect(directive(policy, 'script-src')).toEqual([
			"'self'",
			"'wasm-unsafe-eval'",
			`'sha256-${hash}'`
		]);
	});

	it('lets the page talk only to the api, the login and the storage', () => {
		const policy = contentSecurityPolicy('', origins);

		expect(directive(policy, 'connect-src')).toEqual([
			"'self'",
			'https://api.test',
			'https://auth.test',
			'https://files.test'
		]);
	});
});

describe('headersFile', () => {
	it('lists the headers under a rule for every path', () => {
		const file = headersFile({ 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer' });

		expect(file).toBe('/*\n  X-Frame-Options: DENY\n  Referrer-Policy: no-referrer\n');
	});
});
