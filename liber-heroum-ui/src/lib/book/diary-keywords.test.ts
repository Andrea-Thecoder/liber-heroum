import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ApiClient } from '#lib/api/client.js';
import { DiaryKeywordList, FILTER_DELAY } from './diary-keywords.svelte.js';

type Call = (...args: unknown[]) => Promise<unknown>;

beforeEach(() => {
	vi.useFakeTimers();
});

afterEach(() => {
	vi.useRealTimers();
});

describe('DiaryKeywordList', () => {
	it('searches only its diary after a pause in the typing and keeps the count of all the keywords', async () => {
		const GET = vi
			.fn<Call>()
			.mockResolvedValueOnce({ data: { list: [], totalRows: 12, totalPages: 1, page: 1 } })
			.mockResolvedValue({ data: { list: [], totalRows: 1, totalPages: 1, page: 1 } });
		const list = new DiaryKeywordList({ GET } as unknown as ApiClient, 'd1');
		await list.reload();

		list.type('mar');
		list.type(' marzo ');
		await vi.advanceTimersByTimeAsync(FILTER_DELAY);

		expect(GET).toHaveBeenCalledTimes(2);
		expect(GET).toHaveBeenLastCalledWith('/diaries/{diaryId}/keywords', {
			params: { path: { diaryId: 'd1' }, query: { page: 1, size: 50, keyword: 'marzo' } }
		});
		expect(list.total).toBe(12);
	});

	it('loads the keywords of the diary page by page', async () => {
		const bree = { keyword: 'Bree', pageNumbers: [3] };
		const moria = { keyword: 'Moria', pageNumbers: [4, 5] };
		const GET = vi
			.fn<Call>()
			.mockResolvedValueOnce({ data: { list: [bree], totalRows: 2, totalPages: 2, page: 1 } })
			.mockResolvedValueOnce({ data: { list: [moria], totalRows: 2, totalPages: 2, page: 2 } });
		const list = new DiaryKeywordList({ GET } as unknown as ApiClient, 'd1');

		await list.reload();
		await list.loadMore();

		expect(GET).toHaveBeenLastCalledWith('/diaries/{diaryId}/keywords', {
			params: { path: { diaryId: 'd1' }, query: { page: 2, size: 50 } }
		});
		expect(list.items).toEqual([bree, moria]);
		expect(list.hasMore).toBe(false);
	});

	it('keeps the message of a failure', async () => {
		const GET = vi.fn<Call>().mockResolvedValue({ error: {}, response: { status: 500 } });
		const list = new DiaryKeywordList({ GET } as unknown as ApiClient, 'd1');

		await list.reload();

		expect(list.status).toBe('error');
		expect(list.error).toBe('Non riesco a caricare le parole chiave del diario.');
	});
});
