import { createHash } from 'node:crypto';

export interface SiteOrigins {
	api: string;
	auth: string;
	storage: string | undefined;
}

const INLINE_SCRIPT = /<script>([\s\S]*?)<\/script>/g;

export const CSP_HEADER = 'Content-Security-Policy-Report-Only';

export function siteOrigins(env: Record<string, string | undefined>): SiteOrigins {
	const storage = env['VITE_STORAGE_URL'];
	return {
		api: new URL(env['VITE_API_BASE_URL'] ?? '').origin,
		auth: new URL(env['VITE_SUPABASE_URL'] ?? '').origin,
		storage: storage === undefined || storage === '' ? undefined : new URL(storage).origin
	};
}

function inlineScriptHashes(html: string): string[] {
	return [...html.matchAll(INLINE_SCRIPT)].map(
		([, script = '']) => `'sha256-${createHash('sha256').update(script).digest('base64')}'`
	);
}

export function contentSecurityPolicy(html: string, origins: SiteOrigins): string {
	const storage = origins.storage === undefined ? [] : [origins.storage];
	const directives: Record<string, string[]> = {
		'default-src': ["'self'"],
		'script-src': ["'self'", "'wasm-unsafe-eval'", ...inlineScriptHashes(html)],
		'style-src': ["'self'", "'unsafe-inline'"],
		'img-src': ["'self'", 'data:', 'blob:', ...storage],
		'font-src': ["'self'", 'data:'],
		'connect-src': ["'self'", origins.api, origins.auth, ...storage],
		'object-src': ["'none'"],
		'base-uri': ["'self'"],
		'form-action': ["'self'"],
		'frame-ancestors': ["'none'"]
	};
	return Object.entries(directives)
		.map(([name, sources]) => `${name} ${sources.join(' ')}`)
		.join('; ');
}

export function securityHeaders(html: string, origins: SiteOrigins): Record<string, string> {
	return {
		[CSP_HEADER]: contentSecurityPolicy(html, origins),
		'Strict-Transport-Security': 'max-age=31536000',
		'X-Content-Type-Options': 'nosniff',
		'X-Frame-Options': 'DENY',
		'Referrer-Policy': 'strict-origin-when-cross-origin',
		'Permissions-Policy': 'camera=(), microphone=(), geolocation=()'
	};
}

export function headersFile(headers: Record<string, string>): string {
	const lines = Object.entries(headers).map(([name, value]) => `  ${name}: ${value}`);
	return ['/*', ...lines, ''].join('\n');
}
