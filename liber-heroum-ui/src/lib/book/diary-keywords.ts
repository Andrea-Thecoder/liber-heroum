import type { ApiClient } from '#lib/api/client.js';
import { describeApiError } from '#lib/api/client.js';
import type { PageResult } from '#lib/list/paged-list.svelte.js';

export interface DiaryKeyword {
	keyword: string;
	pageNumbers: number[];
}

export const DIARY_KEYWORDS_SIZE = 50;
export const DIARY_KEYWORDS_FAILURE = 'Non riesco a caricare le parole chiave del diario.';

export async function fetchDiaryKeywords(
	api: ApiClient,
	diaryId: string,
	keyword: string,
	page: number
): Promise<PageResult<DiaryKeyword>> {
	const { data, error } = await api.GET('/diaries/{diaryId}/keywords', {
		params: {
			path: { diaryId },
			query: { page, size: DIARY_KEYWORDS_SIZE, ...(keyword === '' ? {} : { keyword }) }
		}
	});
	if (data === undefined) {
		throw new Error(describeApiError(error, DIARY_KEYWORDS_FAILURE));
	}
	return {
		items: (data.list ?? []).flatMap((found) =>
			found.keyword === undefined
				? []
				: [{ keyword: found.keyword, pageNumbers: found.pageNumbers ?? [] }]
		),
		totalRows: data.totalRows ?? 0,
		totalPages: data.totalPages ?? 0,
		page: data.page ?? page
	};
}
