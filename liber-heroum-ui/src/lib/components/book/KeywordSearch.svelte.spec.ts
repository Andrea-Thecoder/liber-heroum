import { page } from 'vitest/browser';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import '../../../routes/layout.css';
import type { ApiClient } from '#lib/api/client.js';
import { KeywordPageList, type KeywordPageOptions } from '#lib/book/keyword-pages.svelte.js';
import KeywordSearch from './KeywordSearch.svelte';

const GET = vi.fn<(...args: unknown[]) => Promise<unknown>>();

const found = {
	id: 'p8',
	pageNumber: 8,
	contentUpdatedAt: '2026-11-12T12:00:00Z',
	diaryId: 'd1',
	diaryTitle: 'Cronache del Nord',
	characterName: 'Alira dei Salici'
};

function answer(...list: unknown[]): void {
	GET.mockResolvedValue({ data: { list, totalRows: list.length, totalPages: 1, page: 1 } });
}

function open(options: KeywordPageOptions = {}, ongo?: (page: number) => void): void {
	const list = new KeywordPageList({ GET } as unknown as ApiClient, options);
	render(KeywordSearch, { list, hint: 'Cerca qui.', ongo });
}

async function search(text: string): Promise<void> {
	await page.getByRole('searchbox', { name: 'Cerca tra le parole chiave' }).fill(text);
	await page.getByRole('button', { name: 'Cerca', exact: true }).click();
}

beforeEach(async () => {
	GET.mockReset();
	await page.viewport(1280, 900);
});

describe('KeywordSearch', () => {
	it('says diary, character, page and date of each page found, with the way to open it', async () => {
		answer(found);
		open();

		await search('  marzo ');

		await expect.element(page.getByText('Cronache del Nord')).toBeVisible();
		await expect.element(page.getByText('Diario di Alira dei Salici')).toBeVisible();
		await expect
			.element(page.getByText('Pagina 8 · Scritto in data 12 novembre 2026'))
			.toBeVisible();
		await expect
			.element(page.getByRole('link', { name: 'Vai alla pagina 8 di Cronache del Nord' }))
			.toHaveAttribute('href', '/diaries/d1?vista=4&pagina=8');
		expect(GET).toHaveBeenCalledWith('/pages', {
			params: { query: { keyword: 'marzo', page: 1, size: 10 } }
		});
	});

	it('searches one diary after saving it and turns to the page found', async () => {
		answer(found);
		const steps: string[] = [];
		GET.mockImplementation(() => {
			steps.push('search');
			return Promise.resolve({ data: { list: [found], totalRows: 1, totalPages: 1, page: 1 } });
		});
		const ongo = vi.fn<(page: number) => void>();
		open(
			{
				diaryId: 'd1',
				beforeSearch: () => {
					steps.push('save');
					return Promise.resolve();
				}
			},
			ongo
		);

		await search('marzo');
		await page.getByRole('button', { name: 'Vai alla pagina 8' }).click();

		expect(steps).toEqual(['save', 'search']);
		expect(GET).toHaveBeenCalledWith('/pages', {
			params: { query: { keyword: 'marzo', page: 1, size: 10, diaryId: 'd1' } }
		});
		expect(ongo).toHaveBeenCalledWith(8);
	});

	it('says when no keyword matches', async () => {
		answer();
		open();

		await search('drago');

		await expect.element(page.getByText('Nessuna parola chiave contiene «drago».')).toBeVisible();
	});

	it('shows the error of a failed search', async () => {
		GET.mockRejectedValue(new Error('Non riesco a raggiungere il server.'));
		open();

		await search('marzo');

		await expect.element(page.getByRole('alert')).toHaveTextContent('Non riesco a raggiungere');
	});

	it('does not ask the server for a blank text', async () => {
		open();

		await search('   ');

		await expect.element(page.getByText('Cerca qui.')).toBeVisible();
		expect(GET).not.toHaveBeenCalled();
	});

	it('goes back to the start when the search is closed', async () => {
		answer(found);
		open();
		await search('marzo');

		await page.getByRole('button', { name: 'Chiudi la ricerca' }).click();

		await expect.element(page.getByText('Cerca qui.')).toBeVisible();
		await expect.element(page.getByRole('searchbox')).toHaveValue('');
	});

	it.each([320, 390, 768, 1280])(
		'fits a screen %i px wide with buttons easy to touch',
		async (width) => {
			answer({ ...found, diaryTitle: 'Cronachedelnordlunghissime'.repeat(4) });
			await page.viewport(width, 800);
			open();

			await search('marzo');

			const link = page.getByRole('link');
			await expect.element(link).toBeVisible();
			expect(link.element().getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
			expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
		}
	);
});
