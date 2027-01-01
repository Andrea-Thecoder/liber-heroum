import type { JSONContent } from '@tiptap/core';
import type { ApiClient } from '#lib/api/client.js';
import { sameContent, type DiaryPageData, type PagesToSave } from './pages.js';
import { doc } from './test-support.js';

interface Init {
	params: { path: { id: string }; query: { page: string } };
	body: PagesToSave & { content: JSONContent; version: number };
}

const CONFLICT = { error: { status: 409 }, response: { status: 409 } };
const MISSING = { error: { status: 404 }, response: { status: 404 } };

export class FakeServer {
	pages: DiaryPageData[] = [];
	private born = 0;
	private losing = false;
	private offline = false;

	constructor(...texts: string[]) {
		for (const text of texts) {
			this.add(doc(text));
		}
	}

	readonly api = {
		GET: (_path: string, init: Init) =>
			this.answer(() => this.spread(Number(init.params.query.page))),
		PUT: (_path: string, init: Init) => this.answer(() => this.put(init.params.path.id, init.body)),
		PATCH: (_path: string, init: Init) => this.answer(() => this.patch(init.body)),
		DELETE: (_path: string, init: Init) => this.answer(() => this.remove(init.params.path.id))
	} as unknown as ApiClient;

	get texts(): string[] {
		return this.pages.map(({ content }) => textOf(content));
	}

	loseNextAnswer(): void {
		this.losing = true;
	}

	goOffline(offline: boolean): void {
		this.offline = offline;
	}

	write(page: number, text: string): void {
		const found = this.pages[page - 1];
		if (found !== undefined) {
			found.content = doc(text);
			found.version += 1;
		}
	}

	add(content: JSONContent): DiaryPageData {
		this.born += 1;
		const page = {
			id: `s${String(this.born)}`,
			pageNumber: this.pages.length + 1,
			content,
			version: 1
		};
		this.pages.push(page);
		return page;
	}

	delete(page: number): void {
		this.remove(this.pages[page - 1]?.id ?? '');
	}

	spreadData(spread: number): { pages: DiaryPageData[]; totalPages: number } {
		return {
			pages: structuredClone(this.pages.slice(2 * spread - 2, 2 * spread)),
			totalPages: this.pages.length
		};
	}

	private answer(work: () => unknown): Promise<unknown> {
		if (this.offline) {
			return Promise.reject(new TypeError('Failed to fetch'));
		}
		const result = structuredClone(work());
		if (this.losing) {
			this.losing = false;
			return Promise.reject(new TypeError('Failed to fetch'));
		}
		return Promise.resolve(result);
	}

	private spread(spread: number): unknown {
		const { pages, totalPages } = this.spreadData(spread);
		return { data: { list: pages, totalRows: totalPages } };
	}

	private put(id: string, body: { content: JSONContent; version: number }): unknown {
		const page = this.pages.find((item) => item.id === id);
		if (page === undefined) {
			return MISSING;
		}
		if (sameContent(page.content, body.content)) {
			return { data: page };
		}
		if (page.version !== body.version) {
			return CONFLICT;
		}
		page.content = body.content;
		page.version += 1;
		return { data: page };
	}

	private patch({ pageCount, updated, added }: PagesToSave): unknown {
		const before = structuredClone(this.pages);
		const saved: unknown[] = [];
		for (const { id, content, version } of updated) {
			const result = this.put(id, { content, version }) as { data?: unknown };
			if (result.data === undefined) {
				this.pages = before;
				return result;
			}
			saved.push(result.data);
		}
		const following = this.pages.slice(pageCount);
		const repeated =
			following.length === added.length &&
			following.every((page, index) => sameContent(page.content, added[index]?.content ?? {}));
		if (repeated) {
			return { data: [...saved, ...following] };
		}
		if (added.length > 0 && this.pages.length !== pageCount) {
			this.pages = before;
			return CONFLICT;
		}
		return { data: [...saved, ...added.map(({ content }) => this.add(content))] };
	}

	private remove(id: string): unknown {
		const index = this.pages.findIndex((page) => page.id === id);
		if (index >= 0) {
			this.pages.splice(index, 1);
			for (const page of this.pages.slice(index)) {
				page.pageNumber -= 1;
				page.version += 1;
			}
		}
		return { response: { ok: true } };
	}
}

export function textOf(node: JSONContent): string {
	const blocks = node.content ?? [];
	return blocks
		.map((block) => (block.content ?? []).map(({ text }) => text ?? '').join(''))
		.join('|');
}
