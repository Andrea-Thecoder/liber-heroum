import type { ApiClient } from '#lib/api/client.js';
import { PagedList, type PageResult } from '#lib/list/paged-list.svelte.js';
import { DIARY_KEYWORDS_FAILURE, fetchDiaryKeywords, type DiaryKeyword } from './diary-keywords.js';

export const FILTER_DELAY = 300;

export class DiaryKeywordList extends PagedList<DiaryKeyword> {
	draft = $state('');
	filter = $state('');
	total = $state<number | null>(null);

	protected readonly failure = DIARY_KEYWORDS_FAILURE;

	private timer: ReturnType<typeof setTimeout> | undefined;

	constructor(
		private readonly api: ApiClient,
		private readonly diaryId: string
	) {
		super();
	}

	type(text: string): void {
		this.draft = text;
		clearTimeout(this.timer);
		this.timer = setTimeout(() => {
			const filter = this.draft.trim();
			if (filter !== this.filter) {
				this.filter = filter;
				void this.reload();
			}
		}, FILTER_DELAY);
	}

	dispose(): void {
		clearTimeout(this.timer);
	}

	protected async load(page: number): Promise<PageResult<DiaryKeyword>> {
		const filter = this.filter;
		const result = await fetchDiaryKeywords(this.api, this.diaryId, filter, page);
		if (filter === '') {
			this.total = result.totalRows;
		}
		return result;
	}
}
