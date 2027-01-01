import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DRAFT_DELAY, DiaryBook } from './book.svelte.js';
import { createMemoryDraftStore, type DraftStore } from './draft.js';
import { FakeServer, textOf } from './fake-server.js';
import { emptyDoc } from './pages.js';
import { doc } from './test-support.js';

function open(server: FakeServer, drafts: DraftStore, spread = 1): DiaryBook {
	return new DiaryBook(server.api, 'd1', server.spreadData(spread), spread, {
		autoSave: () => false,
		drafts,
		animate: () => false,
		onview: () => undefined
	});
}

async function reopen(server: FakeServer, drafts: DraftStore, spread = 1): Promise<DiaryBook> {
	const book = open(server, drafts, spread);
	book.restore(await drafts.list('d1'));
	await vi.advanceTimersByTimeAsync(0);
	return book;
}

let drafts: DraftStore;

beforeEach(() => {
	vi.useFakeTimers();
	drafts = createMemoryDraftStore();
});

afterEach(() => {
	vi.useRealTimers();
});

describe('a new page while another one is deleted elsewhere', () => {
	it('is saved at the end of the diary when asked to keep mine', async () => {
		const server = new FakeServer('uno', 'due', 'tre');
		const book = open(server, drafts, 2);
		server.delete(1);
		book.update(4, doc('nuova'));
		await book.flush();

		const resolved = await book.resolveConflict('mine');

		expect(resolved).toBe(true);
		expect(server.texts).toEqual(['due', 'tre', 'nuova']);
		expect(textOf(book.content(3))).toBe('nuova');
		expect(book.state).toBe('saved');
	});
});

describe('a save that arrived but whose answer was lost', () => {
	it('goes on from the new page without asking', async () => {
		const server = new FakeServer('uno');
		const book = open(server, drafts);
		book.update(2, doc('ciao'));
		server.loseNextAnswer();
		await book.flush();
		book.update(2, doc('ciao mondo'));

		await book.flush();

		expect(book.conflict).toBeNull();
		expect(server.texts).toEqual(['uno', 'ciao mondo']);
	});

	it('goes on from the saved page without asking', async () => {
		const server = new FakeServer('uno');
		const book = open(server, drafts);
		book.update(1, doc('uno e due'));
		server.loseNextAnswer();
		await book.flush();
		book.update(1, doc('uno e due e tre'));

		await book.flush();

		expect(book.conflict).toBeNull();
		expect(server.texts).toEqual(['uno e due e tre']);
	});

	it('recognizes the first text that arrived even after other failed attempts', async () => {
		const server = new FakeServer('uno');
		const book = open(server, drafts);
		book.update(2, doc('a'));
		server.loseNextAnswer();
		await book.flush();
		server.goOffline(true);
		book.update(2, doc('ab'));
		await book.flush();
		server.goOffline(false);
		book.update(2, doc('abc'));

		await book.flush();

		expect(server.texts).toEqual(['uno', 'abc']);
	});

	it.each([
		['a new page', 2, 'ciao', 'ciao mondo', ['uno', 'ciao mondo']],
		['a page that was there', 1, 'uno e due', 'uno e due e tre', ['uno e due e tre']]
	])(
		'finds the rest of %s after the browser was closed',
		async (_case, page, first, then, expected) => {
			const server = new FakeServer('uno');
			const before = open(server, drafts);
			before.update(page, doc(first));
			server.loseNextAnswer();
			await before.flush();
			before.update(page, doc(then));
			await vi.advanceTimersByTimeAsync(DRAFT_DELAY + 10);
			before.dispose();

			const book = await reopen(server, drafts);
			await book.flush();

			expect(book.conflict).toBeNull();
			expect(server.texts).toEqual(expected);
		}
	);

	it('still asks when the page was really changed elsewhere', async () => {
		const server = new FakeServer('uno');
		const book = open(server, drafts);
		book.update(1, doc('mio'));
		server.loseNextAnswer();
		await book.flush();
		server.write(1, 'telefono');
		book.update(1, doc('mio ancora'));

		await book.flush();

		expect(book.conflict).toEqual({ page: 1, pages: [1] });
		expect(server.texts).toEqual(['telefono']);
	});
});

describe('a new page whose number was taken while the browser was closed', () => {
	it('keeps its text before the one written elsewhere', async () => {
		const server = new FakeServer('uno');
		const before = open(server, drafts);
		before.update(2, doc('mia'));
		await vi.advanceTimersByTimeAsync(DRAFT_DELAY + 10);
		before.dispose();
		server.add(doc('telefono'));

		const book = await reopen(server, drafts);
		await book.flush();

		expect(server.texts).toEqual(['uno', 'mia|telefono']);
	});
});

describe('two new pages', () => {
	it('keep their order when the first is emptied, saved and written again', async () => {
		const server = new FakeServer('uno', 'due');
		const book = open(server, drafts, 2);
		book.update(3, doc('tre'));
		book.update(4, doc('quattro'));
		book.update(3, emptyDoc());
		await book.flush();
		book.update(3, doc('tre di nuovo'));

		await book.flush();

		expect(server.texts).toEqual(['uno', 'due', 'tre di nuovo', 'quattro']);
	});
});

describe('tied copies changed elsewhere while the browser was closed', () => {
	async function closeWithTiedCopies(server: FakeServer): Promise<void> {
		const before = open(server, drafts);
		before.activate(1);
		await before.spill(1, doc('avanzo'), null);
		before.update(1, doc('corta'));
		await vi.advanceTimersByTimeAsync(DRAFT_DELAY + 10);
		before.dispose();
		server.write(1, 'telefono uno');
		server.write(2, 'telefono due');
	}

	it('are given up together with one question', async () => {
		const server = new FakeServer('uno', 'due');
		await closeWithTiedCopies(server);
		const book = await reopen(server, drafts);

		await book.resolveConflict('theirs');

		expect(book.conflict).toBeNull();
		expect([textOf(book.content(1)), textOf(book.content(2))]).toEqual([
			'telefono uno',
			'telefono due'
		]);
		expect(await drafts.list('d1')).toEqual([]);
	});

	it('are kept together with one question', async () => {
		const server = new FakeServer('uno', 'due');
		await closeWithTiedCopies(server);
		const book = await reopen(server, drafts);

		await book.resolveConflict('mine');

		expect(book.conflict).toBeNull();
		expect(server.texts).toEqual(['corta', 'avanzo|due']);
	});
});

describe('new pages written without the network before the browser was closed', () => {
	async function closeAfter(
		server: FakeServer,
		write: (book: DiaryBook) => unknown
	): Promise<void> {
		server.goOffline(true);
		const before = open(server, drafts);
		await write(before);
		await before.flush();
		await vi.advanceTimersByTimeAsync(DRAFT_DELAY + 10);
		before.dispose();
		server.goOffline(false);
	}

	it('all come back in order when they were pasted together', async () => {
		const server = new FakeServer('uno');
		await closeAfter(server, (book) =>
			book.spillAcross(1, [doc('due'), doc('tre'), doc('quattro'), doc('cinque')], null)
		);

		const book = await reopen(server, drafts);
		await book.flush();

		expect(server.texts).toEqual(['uno', 'due', 'tre', 'quattro', 'cinque']);
		expect(await drafts.list('d1')).toEqual([]);
	});

	it('all come back in order when they were written one by one', async () => {
		const server = new FakeServer('uno');
		await closeAfter(server, (book) => {
			book.update(2, doc('due'));
			book.update(3, doc('tre'));
			book.update(4, doc('quattro'));
		});

		const book = await reopen(server, drafts);
		await book.flush();

		expect(server.texts).toEqual(['uno', 'due', 'tre', 'quattro']);
	});

	it('come back one after the other when one in the middle was left blank', async () => {
		const server = new FakeServer('uno');
		await closeAfter(server, (book) => {
			book.update(2, doc('due'));
			book.update(3, doc('via'));
			book.update(4, doc('quattro'));
			book.update(3, emptyDoc());
		});

		const book = await reopen(server, drafts);
		await book.flush();

		expect(server.texts).toEqual(['uno', 'due', 'quattro']);
		expect(await drafts.list('d1')).toEqual([]);
	});

	it('come back at the end when the diary got shorter meanwhile', async () => {
		const server = new FakeServer('uno', 'due');
		await closeAfter(server, (book) => {
			book.update(3, doc('tre'));
			book.update(4, doc('quattro'));
		});
		server.delete(2);

		const book = await reopen(server, drafts);
		await book.flush();

		expect(server.texts).toEqual(['uno', 'tre', 'quattro']);
		expect(await drafts.list('d1')).toEqual([]);
	});

	it('stay on the device when they are closed in again before being saved', async () => {
		const server = new FakeServer('uno');
		await closeAfter(server, (book) =>
			book.spillAcross(1, [doc('due'), doc('tre'), doc('quattro')], null)
		);
		const second = await reopen(server, drafts);
		second.dispose();

		const third = await reopen(server, drafts);
		await third.flush();

		expect(server.texts).toEqual(['uno', 'due', 'tre', 'quattro']);
	});
});
