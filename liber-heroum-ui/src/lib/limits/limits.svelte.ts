import { getPublicApi } from '#lib/api/public.js';
import { fetchLimits } from './api.js';
import { DEFAULT_LIMITS, type Limits } from './values.js';

export class SiteLimits {
	value = $state.raw<Limits>(DEFAULT_LIMITS);

	private loading: Promise<void> | undefined;

	load(): Promise<void> {
		this.loading ??= this.read();
		return this.loading;
	}

	private async read(): Promise<void> {
		try {
			this.value = await fetchLimits(getPublicApi());
		} catch {
			this.loading = undefined;
		}
	}
}

export const siteLimits = new SiteLimits();
