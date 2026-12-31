import type { ApiClient } from '#lib/api/client.js';
import { PagedList, type PageResult } from '#lib/list/paged-list.svelte.js';
import { fetchKeywordPages, type KeywordPage } from './keyword-pages.js';

export interface KeywordPageOptions {
	diaryId?: string;
	beforeSearch?: () => Promise<unknown>;
}

export class KeywordPageList extends PagedList<KeywordPage> {
	draft = $state('');
	keyword = $state('');

	protected readonly failure = 'Non riesco a cercare tra le parole chiave.';

	constructor(
		private readonly api: ApiClient,
		private readonly options: KeywordPageOptions = {}
	) {
		super();
	}

	async search(): Promise<void> {
		this.keyword = this.draft.trim();
		this.items = [];
		if (this.keyword !== '') {
			await this.reload();
		}
	}

	clear(): void {
		this.draft = '';
		this.keyword = '';
		this.items = [];
	}

	protected async load(page: number): Promise<PageResult<KeywordPage>> {
		const keyword = this.keyword;
		if (page === 1) {
			await this.options.beforeSearch?.();
		}
		return fetchKeywordPages(this.api, { keyword, diaryId: this.options.diaryId, page });
	}
}
