import { describeApiError, type ApiClient } from '#lib/api/client.js';
import type { components } from '#lib/api/schema.js';
import type { PageResult } from '#lib/list/paged-list.svelte.js';

export type KeywordPage = Required<components['schemas']['BaseKeywordPageDTO']>;

export const KEYWORD_PAGES_SIZE = 10;

export interface KeywordPageQuery {
	keyword: string;
	diaryId?: string | undefined;
	page: number;
}

export async function fetchKeywordPages(
	api: ApiClient,
	{ keyword, diaryId, page }: KeywordPageQuery
): Promise<PageResult<KeywordPage>> {
	const { data, error } = await api.GET('/pages', {
		params: {
			query: {
				keyword,
				page,
				size: KEYWORD_PAGES_SIZE,
				...(diaryId === undefined ? {} : { diaryId })
			}
		}
	});
	if (data === undefined) {
		throw new Error(describeApiError(error, 'Non riesco a cercare tra le parole chiave.'));
	}
	return {
		items: (data.list ?? []) as KeywordPage[],
		totalRows: data.totalRows ?? 0,
		totalPages: data.totalPages ?? 0,
		page: data.page ?? page
	};
}
