import { z } from '#lib/zod.js';

const claimsSchema = z.object({
	amr: z.array(z.object({ method: z.string(), timestamp: z.number() }))
});

function readClaims(token: string): unknown {
	const payload = token.split('.')[1] ?? '';
	try {
		return JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')));
	} catch {
		return null;
	}
}

export function lastLoginSeconds(token: string): number | null {
	const claims = claimsSchema.safeParse(readClaims(token));
	if (!claims.success) {
		return null;
	}
	const times = claims.data.amr
		.filter(({ method }) => method !== 'token_refresh')
		.map(({ timestamp }) => timestamp);
	return times.length === 0 ? null : Math.max(...times);
}
