import type { ApiClient } from '#lib/api/client.js';
import { limitsSchema, type Limits } from './values.js';

const TIMEOUT_MS = 3000;

export async function fetchLimits(api: ApiClient): Promise<Limits> {
	const { data } = await api.GET('/limits', { signal: AbortSignal.timeout(TIMEOUT_MS) });
	return limitsSchema.parse(data);
}
