import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApiClient } from '#lib/api/client.js';
import { respondInOrder } from '#lib/test-support.js';
import { SiteLimits } from './limits.svelte.js';
import { fillText, limitValues } from './text.js';
import { DEFAULT_LIMITS, type Limits } from './values.js';

const send = vi.fn<(request: Request) => Promise<Response>>();

vi.mock('#lib/api/public.js', () => ({
	getPublicApi: () =>
		createApiClient({ baseUrl: 'http://api.test', fetch: (request) => send(request as Request) })
}));

const bigger: Limits = {
	...DEFAULT_LIMITS,
	upload: { maxFileBytes: 100 * 1024 * 1024 },
	diary: { ...DEFAULT_LIMITS.diary, maxPages: 200 }
};

function answer(...responses: Response[]): void {
	const next = respondInOrder(...responses);
	send.mockImplementation(() => Promise.resolve(next()));
}

describe('SiteLimits', () => {
	beforeEach(() => {
		send.mockReset();
	});

	it('writes the limits given by the API in the texts, without a login', async () => {
		answer(Response.json(bigger));
		const limits = new SiteLimits();

		await limits.load();

		expect(fillText('{maxSheetSize}, {maxPages} pagine', limitValues(limits.value))).toBe(
			'100 MB, 200 pagine'
		);
		expect(send.mock.calls[0]?.[0].headers.has('Authorization')).toBe(false);
	});

	it.each([
		['an error', () => new Response(null, { status: 500 })],
		['limits it does not know', () => Response.json({ plans: {} })],
		['a limit that makes no sense', () => Response.json({ ...bigger, upload: { maxFileBytes: 0 } })]
	])('keeps the default limits when the API answers with %s', async (_case, response) => {
		answer(response());
		const limits = new SiteLimits();

		await limits.load();

		expect(limits.value).toEqual(DEFAULT_LIMITS);
	});

	it('asks again after a failure and only once after a success', async () => {
		answer(new Response(null, { status: 503 }), Response.json(bigger));
		const limits = new SiteLimits();

		await limits.load();
		await limits.load();
		await limits.load();

		expect(limits.value).toEqual(bigger);
	});
});

describe('limitValues', () => {
	it('says that a plan has no limit', () => {
		const free = { ...DEFAULT_LIMITS.plans.free, maxCharacters: null };

		const values = limitValues({ ...DEFAULT_LIMITS, plans: { ...DEFAULT_LIMITS.plans, free } });

		expect(values['freeMaxCharacters']).toBe('illimitati');
	});
});
