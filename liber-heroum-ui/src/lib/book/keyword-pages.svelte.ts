import type { ApiClient } from '#lib/api/client.js';
import { PagedList, type PageResult } from '#lib/list/paged-list.svelte.js';
import { fetchKeywordPages, type KeywordPage } from './keyword-pages.js';

export class KeywordPageList extends PagedList<KeywordPage> {
	draft = $state('');
	keyword = $state('');

	protected readonly failure = 'Non riesco a cercare tra le parole chiave.';

	constructor(private readonly api: ApiClient) {
		super();
	}

	async search(): Promise<void> {
		this.keyword = this.draft.trim();
		this.items = [];
		if (this.keyword !== '') {
			await this.reload();
		}
	}

	async refresh(): Promise<void> {
		if (this.keyword !== '') {
			await this.reload();
		}
	}

	clear(): void {
		this.draft = '';
		this.keyword = '';
		this.items = [];
	}

	protected load(page: number): Promise<PageResult<KeywordPage>> {
		return fetchKeywordPages(this.api, this.keyword, page);
	}
}
