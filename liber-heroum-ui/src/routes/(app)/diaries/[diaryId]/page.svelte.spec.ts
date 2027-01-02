import { page, userEvent } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { JSONContent } from '@tiptap/core';
import '../../../layout.css';

type Call = (...args: unknown[]) => Promise<unknown>;

const { api, navigation } = vi.hoisted(() => ({
	api: {
		GET: vi.fn<Call>(),
		POST: vi.fn<Call>(),
		PUT: vi.fn<Call>(),
		PATCH: vi.fn<Call>(),
		DELETE: vi.fn<Call>()
	},
	navigation: {
		goto: vi.fn<(...args: unknown[]) => Promise<void>>(),
		beforeNavigate: vi.fn<(...args: unknown[]) => void>(),
		onNavigate: vi.fn<(...args: unknown[]) => void>()
	}
}));

vi.mock('#lib/api/index.js', () => ({ getApi: () => api }));
vi.mock('$app/navigation', () => navigation);
vi.mock('$app/state', async () => {
	const { pageState } = await import('./page-state.svelte.js');
	return { page: pageState };
});

import { DEFAULT_PREFERENCES } from '#lib/settings/preferences.js';
import { preferences } from '#lib/settings/preferences.svelte.js';
import type { Bookmark } from '#lib/book/bookmark.js';
import { caretLine, moveCaret } from '#lib/book/caret-test-support.js';
import { clearAllDrafts, type Draft } from '#lib/book/draft.js';
import { emptyDoc, type PagesToSave, type SpreadData } from '#lib/book/pages.js';
import {
	characterFixture,
	diaryFixture,
	doc,
	draftFixture,
	serveBook,
	spreadData
} from '#lib/book/test-support.js';
import { answerByPath, required, settle } from '#lib/test-support.js';
import { chooseAndCrop, samplePng } from '#lib/ui/test-image.js';
import { accessibilityProblems } from '#lib/axe-test-support.js';
import Page from './+page.svelte';
import { pageState, setPageUrl, setShallowUrl } from './page-state.svelte.js';

const diary = diaryFixture;
const character = characterFixture;

function spreadOf(total: number, spread: number): SpreadData {
	return spreadData(total, spread, (number) => `Testo della pagina ${String(number)}`);
}

function mockServer(total: number): void {
	serveBook(api, total, (number) => `Testo della pagina ${String(number)}`);
}

function renderPage(
	total: number,
	spread = 1,
	drafts: Draft[] = [],
	bookmark: Bookmark | null = null
): void {
	setPageUrl(`http://localhost/diaries/d1?vista=${String(spread)}`);
	render(Page, {
		data: { diary, character, initial: spreadOf(total, spread), spread, drafts, bookmark },
		params: { diaryId: 'd1' }
	} as never);
}

const LEAF = '.leaf-swing';

const SLIDE = '.page-slide-arrive';

function leafShown(selector = LEAF): boolean {
	return document.querySelector(selector) !== null;
}

function watchLeaf(selector = LEAF): () => boolean {
	let seen = leafShown(selector);
	const observer = new MutationObserver(() => {
		seen = seen || leafShown(selector);
	});
	observer.observe(document.body, { childList: true, subtree: true });
	onTestFinished(() => {
		observer.disconnect();
	});
	return () => seen;
}

function pagesSaved(): { updated: number; added: number } {
	const bodies = api.PATCH.mock.calls.map((call) => (call[1] as { body: PagesToSave }).body);
	return {
		updated: bodies.flatMap(({ updated }) => updated).length,
		added: bodies.flatMap(({ added }) => added).length
	};
}

function putCalls(): unknown[][] {
	return api.PUT.mock.calls;
}

async function typeLines(lines: string[]): Promise<void> {
	for (const line of lines) {
		await userEvent.keyboard(line);
	}
}

function enteredLines(label: string, from: number, to: number): string[] {
	return Array.from(
		{ length: to - from + 1 },
		(_, index) => `{Enter}${label} ${String(from + index)}`
	);
}

function numberedLines(label: string, count: number): string[] {
	return Array.from(
		{ length: count },
		(_, index) => `${label} ${String(index + 1)}${index + 1 < count ? '{Enter}' : ''}`
	);
}

afterEach(() => {
	Reflect.deleteProperty(document, 'visibilityState');
});

beforeEach(async () => {
	await clearAllDrafts();
	vi.clearAllMocks();
	api.GET.mockReset();
	api.POST.mockReset();
	api.PATCH.mockReset();
	api.PUT.mockReset();
	api.DELETE.mockReset();
	navigation.goto.mockImplementation(async (href: unknown, options: unknown) => {
		await Promise.resolve();
		if ((options as { shallow?: boolean } | undefined)?.shallow === true) {
			setShallowUrl(String(href));
		} else {
			setPageUrl(String(href));
		}
	});
	preferences.value = { ...DEFAULT_PREFERENCES, pageTurn: false, autoSaveDelay: 1 };
	await page.viewport(1280, 900);
});

describe('open diary', () => {
	it.each(['pergamena', 'viola'])(
		'has no WCAG A or AA problem that axe can find in the %s theme',
		async (theme) => {
			mockServer(23);
			renderPage(23);
			await expect.element(page.getByRole('textbox', { name: 'Pagina 2' })).toBeVisible();

			const problems = await accessibilityProblems(theme);

			expect(problems).toEqual([]);
		}
	);

	it('shows the recap, the counter and the two pages', async () => {
		mockServer(23);
		renderPage(23);

		await expect
			.element(page.getByRole('heading', { level: 1 }))
			.toHaveTextContent('Cronache del Nord');
		await expect.element(page.getByText('Alira dei Salici')).toBeVisible();
		await expect.element(page.getByText('Il Nord Spezzato')).toBeVisible();
		await expect.element(page.getByText('Pagine 1 e 2 di 23')).toBeVisible();
		await expect.element(page.getByText('Salvato', { exact: true })).toBeVisible();
		await expect
			.element(page.getByRole('textbox', { name: 'Pagina 1' }))
			.toHaveTextContent('Testo della pagina 1');
		await expect
			.element(page.getByRole('textbox', { name: 'Pagina 2' }))
			.toHaveTextContent('Testo della pagina 2');
		await expect.element(page.getByText('23 pagine scritte')).toBeVisible();
	});

	it('reminds that Ctrl+S saves at once', async () => {
		mockServer(4);
		renderPage(4);

		await expect.element(page.getByText('per salvare subito')).toBeVisible();
	});

	it('links back to the diaries of the character', async () => {
		mockServer(4);
		renderPage(4);

		await expect
			.element(page.getByRole('link', { name: /I diari di Alira dei Salici/ }))
			.toHaveAttribute('href', '/characters/c1');
	});

	it('has the next corner and no previous corner on the first spread', async () => {
		mockServer(23);
		renderPage(23);

		await expect.element(page.getByRole('button', { name: 'Pagine successive' })).toBeVisible();
		expect(page.getByRole('button', { name: 'Pagine precedenti' }).elements()).toHaveLength(0);
	});

	it('has the previous corner and no next corner on the last spread', async () => {
		mockServer(4);
		renderPage(4, 2);

		await expect.element(page.getByRole('button', { name: 'Pagine precedenti' })).toBeVisible();
		expect(page.getByRole('button', { name: 'Pagine successive' }).elements()).toHaveLength(0);
		await expect.element(page.getByText('Pagine 3 e 4 di 4')).toBeVisible();
	});

	it('shows a blank sheet after an odd last page', async () => {
		mockServer(23);
		renderPage(23, 12);

		await expect.element(page.getByText('Pagina 23 di 23')).toBeVisible();
		expect(page.getByText('Comincia a scrivere la tua storia...').elements()).toHaveLength(0);
		await expect.element(page.getByRole('textbox', { name: 'Pagina 23' })).toBeVisible();
		await expect
			.element(page.getByRole('textbox', { name: 'Pagina 24' }))
			.toHaveAttribute('contenteditable', 'false');
	});

	it('says why the sheet after the last page cannot be written yet', async () => {
		mockServer(23);
		renderPage(23, 12);

		await expect
			.element(page.getByText('Questa pagina si apre quando la precedente è piena.'))
			.toBeVisible();
	});

	it('guides the first page of an empty diary', async () => {
		mockServer(0);
		renderPage(0);

		await expect.element(page.getByText('Nessuna pagina ancora')).toBeVisible();
		await expect.element(page.getByText('Comincia a scrivere la tua storia...')).toBeVisible();
		expect(page.getByText('Comincia a scrivere la tua storia...').elements()).toHaveLength(1);
		expect(
			page.getByRole('button', { name: /Pagine (successive|precedenti)/ }).elements()
		).toHaveLength(0);
	});

	it('says the diary is full at one hundred pages', async () => {
		mockServer(100);
		renderPage(100, 50);

		await expect.element(page.getByText(/Il diario è pieno: 100 pagine su 100/)).toBeVisible();
		await expect
			.element(page.getByRole('link', { name: 'Nuovo diario' }))
			.toHaveAttribute('href', '/characters/c1');
		expect(page.getByRole('button', { name: 'Pagine successive' }).elements()).toHaveLength(0);
		await expect.element(page.getByText('100 pagine scritte')).toBeVisible();
	});
});

describe('turning pages', () => {
	it('opens the next spread from the corner', async () => {
		mockServer(23);
		renderPage(23);

		await page.getByRole('button', { name: 'Pagine successive' }).click();

		await expect.element(page.getByText('Pagine 3 e 4 di 23')).toBeVisible();
		await expect
			.element(page.getByRole('textbox', { name: 'Pagina 3' }))
			.toHaveTextContent('Testo della pagina 3');
		await expect.element(page.getByRole('button', { name: 'Pagine precedenti' })).toBeVisible();
		expect(navigation.goto).toHaveBeenCalledWith('/diaries/d1?vista=2', { shallow: true });
	});

	it('stays on the spread it turned to while the page address is still the one it was loaded with', async () => {
		mockServer(23);
		renderPage(23);

		await page.getByRole('button', { name: 'Pagine successive' }).click();
		await expect.element(page.getByText('Pagine 3 e 4 di 23')).toBeVisible();
		await vi.waitFor(() => {
			expect(pageState.shallow?.url.search).toBe('?vista=2');
		});
		await settle();

		await expect.element(page.getByText('Pagine 3 e 4 di 23')).toBeVisible();
	});

	it('goes back from the corner', async () => {
		mockServer(23);
		renderPage(23, 3);

		await page.getByRole('button', { name: 'Pagine precedenti' }).click();

		await expect.element(page.getByText('Pagine 3 e 4 di 23')).toBeVisible();
	});

	it('turns with Alt and the arrows', async () => {
		mockServer(23);
		renderPage(23);

		await userEvent.keyboard('{Alt>}{ArrowRight}{/Alt}');
		await expect.element(page.getByText('Pagine 3 e 4 di 23')).toBeVisible();

		await userEvent.keyboard('{Alt>}{ArrowLeft}{/Alt}');
		await expect.element(page.getByText('Pagine 1 e 2 di 23')).toBeVisible();
	});

	it('scrolls the pages from the bar under the book', async () => {
		mockServer(23);
		renderPage(23);

		const slider = page.getByRole('slider', { name: 'Sfoglia le pagine' });
		expect(page.getByRole('spinbutton').elements()).toHaveLength(0);
		expect(page.getByRole('button', { name: 'Vai' }).elements()).toHaveLength(0);
		await expect.element(slider).toHaveAttribute('max', '12');
		await expect.element(slider).toHaveAttribute('aria-valuetext', 'Pagine 1 e 2 di 23');

		slider.element().focus();
		await userEvent.keyboard('{ArrowRight}');
		await expect.element(page.getByText('Pagine 3 e 4 di 23')).toBeVisible();
		await expect.element(slider).toHaveAttribute('aria-valuetext', 'Pagine 3 e 4 di 23');

		await userEvent.keyboard('{End}');
		await expect.element(page.getByText('Pagina 23 di 23')).toBeVisible();

		await userEvent.keyboard('{Home}');
		await expect.element(page.getByText('Pagine 1 e 2 di 23')).toBeVisible();
	});

	it('keeps the handle where it was dropped while the pages turn', async () => {
		mockServer(23);
		preferences.value = { ...DEFAULT_PREFERENCES, pageTurn: true };
		renderPage(23);

		const slider = page.getByRole('slider', { name: 'Sfoglia le pagine' });
		slider.element().focus();
		await userEvent.keyboard('{End}');
		expect(slider.element()).toHaveProperty('value', '12');
		await vi.waitFor(() => {
			expect(leafShown()).toBe(true);
		});
		expect(slider.element()).toHaveProperty('value', '12');
		await expect.element(page.getByText('Pagina 23 di 23')).toBeVisible();
		expect(slider.element()).toHaveProperty('value', '12');
	});

	it('keeps the bar still when the diary has a single page', async () => {
		mockServer(1);
		renderPage(1);

		await expect.element(page.getByRole('slider', { name: 'Sfoglia le pagine' })).toBeDisabled();
	});

	it('shows the turning leaf while the page turns and removes it afterwards', async () => {
		mockServer(23);
		preferences.value = { ...DEFAULT_PREFERENCES, pageTurn: true };
		renderPage(23);

		await page.getByRole('button', { name: 'Pagine successive' }).click();

		await vi.waitFor(() => {
			expect(leafShown()).toBe(true);
		});
		await expect.element(page.getByText('Pagine 3 e 4 di 23')).toBeVisible();
		await vi.waitFor(() => {
			expect(leafShown()).toBe(false);
		});
	});

	it('slides the page instead of flipping a leaf when the book shows a single page', async () => {
		await page.viewport(360, 740);
		mockServer(23);
		preferences.value = { ...DEFAULT_PREFERENCES, pageTurn: true, reduceMotion: false };
		renderPage(23);
		const leafSeen = watchLeaf();
		const slideSeen = watchLeaf(SLIDE);

		await page.getByRole('button', { name: 'Pagine successive' }).click();

		await expect.element(page.getByText('Pagina 2 di 23')).toBeVisible();
		expect(slideSeen()).toBe(true);
		expect(leafSeen()).toBe(false);
		await vi.waitFor(() => {
			expect(leafShown(SLIDE)).toBe(false);
		});
	});

	it('keeps the leaf for the two pages of a wide screen', async () => {
		mockServer(23);
		preferences.value = { ...DEFAULT_PREFERENCES, pageTurn: true, reduceMotion: false };
		renderPage(23);
		const slideSeen = watchLeaf(SLIDE);

		await page.getByRole('button', { name: 'Pagine successive' }).click();

		await expect.element(page.getByText('Pagine 3 e 4 di 23')).toBeVisible();
		expect(slideSeen()).toBe(false);
	});

	it('turns without the leaf when the reduced motion preference is on', async () => {
		mockServer(23);
		preferences.value = { ...DEFAULT_PREFERENCES, pageTurn: true, reduceMotion: true };
		renderPage(23);
		const leafSeen = watchLeaf();

		await page.getByRole('button', { name: 'Pagine successive' }).click();

		await expect.element(page.getByText('Pagine 3 e 4 di 23')).toBeVisible();
		expect(leafSeen()).toBe(false);
	});

	it('turns with the leaf when the page turn is on and motion is not reduced', async () => {
		mockServer(23);
		preferences.value = { ...DEFAULT_PREFERENCES, pageTurn: true, reduceMotion: false };
		renderPage(23);
		const leafSeen = watchLeaf();

		await page.getByRole('button', { name: 'Pagine successive' }).click();

		await expect.element(page.getByText('Pagine 3 e 4 di 23')).toBeVisible();
		expect(leafSeen()).toBe(true);
	});

	it('does not turn with Alt and the arrows while the cursor is in the editor', async () => {
		mockServer(23);
		renderPage(23);
		await page.getByRole('textbox', { name: 'Pagina 1' }).click();

		await userEvent.keyboard('{Alt>}{ArrowRight}{/Alt}');
		await settle();

		expect(navigation.goto).not.toHaveBeenCalled();
	});

	it('keeps the spread in the editor when Alt and the left arrow are pressed there', async () => {
		mockServer(23);
		renderPage(23, 3);
		await page.getByRole('textbox', { name: 'Pagina 5' }).click();

		await userEvent.keyboard('{Alt>}{ArrowLeft}{/Alt}');
		await settle();

		await expect.element(page.getByText('Pagine 5 e 6 di 23')).toBeVisible();
	});

	it('turns with Alt and the arrows when the focus is on a link', async () => {
		mockServer(23);
		renderPage(23);
		page
			.getByRole('link', { name: /I diari di Alira dei Salici/ })
			.element()
			.focus();

		await userEvent.keyboard('{Alt>}{ArrowRight}{/Alt}');

		await expect.element(page.getByText('Pagine 3 e 4 di 23')).toBeVisible();
	});

	it('stays on the page and shows the error when the save before turning fails', async () => {
		mockServer(23);
		api.PUT.mockResolvedValue({ error: { title: 'Rete assente' }, response: { status: 500 } });
		renderPage(23);

		await page.getByRole('textbox', { name: 'Pagina 1' }).click();
		await userEvent.keyboard('x');
		await page.getByRole('button', { name: 'Pagine successive' }).click();

		await expect
			.element(page.getByRole('alert'))
			.toHaveTextContent('La pagina 1 non è stata salvata');
		await expect.element(page.getByText('Pagine 1 e 2 di 23')).toBeVisible();
	});
});

describe('writing', () => {
	it('saves the page after a pause in writing', async () => {
		mockServer(23);
		renderPage(23);

		await page.getByRole('textbox', { name: 'Pagina 1' }).click();
		await moveCaret(page.getByRole('textbox', { name: 'Pagina 1' }), 'End');
		await userEvent.keyboard('!');

		await expect.element(page.getByText('Da salvare', { exact: true })).toBeVisible();
		expect(page.getByText('Salvataggio…').elements()).toHaveLength(0);
		await vi.waitFor(
			() => {
				expect(putCalls()).toHaveLength(1);
			},
			{ timeout: 4000 }
		);
		const call = putCalls()[0];
		expect(call?.[0]).toBe('/pages/{id}');
		expect(JSON.stringify(call?.[1])).toContain('Testo della pagina 1!');
		await expect.element(page.getByText('Salvato', { exact: true })).toBeVisible();
	});

	it(
		'creates the first page of an empty diary only when there is text',
		{ timeout: 20000 },
		async () => {
			mockServer(0);
			renderPage(0);

			await page.getByRole('textbox', { name: 'Pagina 1' }).click();
			await userEvent.keyboard('{Enter}');
			await expect.element(page.getByText('Salvato', { exact: true })).toBeVisible();
			expect(api.PATCH).not.toHaveBeenCalled();

			await userEvent.keyboard('Primo giorno');
			await vi.waitFor(
				() => {
					expect(api.PATCH).toHaveBeenCalledTimes(1);
				},
				{ timeout: 4000 }
			);
			await expect.element(page.getByText('Pagina 1 di 1')).toBeVisible();
		}
	);

	it('shows the failure, keeps the text and saves again on retry', async () => {
		mockServer(23);
		api.PUT.mockResolvedValueOnce({ error: { title: 'Rete assente' }, response: { status: 500 } });
		renderPage(23);

		await page.getByRole('textbox', { name: 'Pagina 1' }).click();
		await userEvent.keyboard('!');
		await expect
			.element(page.getByRole('alert'), { timeout: 4000 })
			.toHaveTextContent('La pagina 1 non è stata salvata');
		await expect.element(page.getByText('Non salvato', { exact: true })).toBeVisible();
		await expect.element(page.getByRole('textbox', { name: 'Pagina 1' })).toHaveTextContent('!');

		await page.getByRole('button', { name: 'Riprova ora' }).click();

		await expect.element(page.getByText('Salvato', { exact: true })).toBeVisible();
		expect(page.getByRole('alert').elements()).toHaveLength(0);
	});

	describe('when the API refuses the page', () => {
		const refusal = {
			error: { title: 'Contenuto non valido', status: 400 },
			response: { status: 400 }
		};

		async function typeRefused(): Promise<void> {
			mockServer(23);
			api.PUT.mockResolvedValueOnce(refusal);
			renderPage(23);
			await page.getByRole('textbox', { name: 'Pagina 1' }).click();
			await userEvent.keyboard('!');
		}

		it('shows the message of the API and says the text is not lost', async () => {
			await typeRefused();

			await expect
				.element(page.getByRole('alert'), { timeout: 4000 })
				.toHaveTextContent(
					'La pagina 1 non è stata salvata: Contenuto non valido Il testo è ancora presente in questa pagina.'
				);
		});

		it('offers to retry now', async () => {
			await typeRefused();

			await expect
				.element(page.getByRole('button', { name: 'Riprova ora' }), { timeout: 4000 })
				.toBeVisible();
		});

		it('keeps the text in the page', async () => {
			await typeRefused();
			await expect.element(page.getByRole('alert'), { timeout: 4000 }).toBeVisible();

			await expect.element(page.getByRole('textbox', { name: 'Pagina 1' })).toHaveTextContent('!');
		});

		it('saves again on retry and removes the banner', async () => {
			await typeRefused();
			await expect.element(page.getByRole('alert'), { timeout: 4000 }).toBeVisible();

			await page.getByRole('button', { name: 'Riprova ora' }).click();

			await expect.element(page.getByText('Salvato', { exact: true })).toBeVisible();
			expect(page.getByRole('alert').elements()).toHaveLength(0);
		});
	});

	it('says the page was deleted elsewhere and offers no retry', async () => {
		mockServer(23);
		api.PUT.mockResolvedValue({
			error: { title: 'Pagina non trovata', status: 404 },
			response: { status: 404 }
		});
		renderPage(23);

		await page.getByRole('textbox', { name: 'Pagina 1' }).click();
		await userEvent.keyboard('!');

		await expect
			.element(page.getByRole('alert'), { timeout: 4000 })
			.toHaveTextContent(
				'Pagina 1: Questa pagina è stata eliminata altrove: copia il testo se ti serve e ricarica il diario.'
			);
		expect(page.getByRole('button', { name: 'Riprova ora' }).elements()).toHaveLength(0);
		await expect.element(page.getByRole('textbox', { name: 'Pagina 1' })).toHaveTextContent('!');
	});

	it('says it is offline, keeps the text and saves when the connection comes back', async () => {
		mockServer(23);
		api.PUT.mockRejectedValueOnce(new TypeError('Failed to fetch'));
		renderPage(23);

		await page.getByRole('textbox', { name: 'Pagina 1' }).click();
		await userEvent.keyboard('!');
		await expect
			.element(page.getByRole('alert'), { timeout: 4000 })
			.toHaveTextContent('Sei offline');
		await expect.element(page.getByText('Offline', { exact: true })).toBeVisible();
		await expect.element(page.getByRole('textbox', { name: 'Pagina 1' })).toHaveTextContent('!');

		window.dispatchEvent(new Event('online'));

		await expect.element(page.getByText('Salvato', { exact: true })).toBeVisible();
		expect(page.getByRole('alert').elements()).toHaveLength(0);
	});

	it('asks which version to keep after a conflict and saves mine over the saved one', async () => {
		mockServer(23);
		api.PUT.mockResolvedValueOnce({
			error: { title: 'CONFLICT', status: 409 },
			response: { status: 409 }
		});
		renderPage(23);

		await page.getByRole('textbox', { name: 'Pagina 1' }).click();
		await userEvent.keyboard('!');
		await expect
			.element(page.getByRole('alert'), { timeout: 4000 })
			.toHaveTextContent('modificata altrove');
		await expect.element(page.getByText('Conflitto', { exact: true })).toBeVisible();
		await expect.element(page.getByRole('textbox', { name: 'Pagina 1' })).toHaveTextContent('!');

		api.GET.mockImplementation(() =>
			Promise.resolve({
				data: {
					list: [{ id: 'p1', pageNumber: 1, content: doc('Scritto altrove'), version: 7 }],
					totalRows: 23
				}
			})
		);
		await page.getByRole('button', { name: 'Tieni la mia versione' }).click();

		await expect.element(page.getByText('Salvato', { exact: true })).toBeVisible();
		expect(page.getByRole('alert').elements()).toHaveLength(0);
		expect(JSON.stringify(putCalls()[1]?.[1])).toContain('"version":7');
		await expect.element(page.getByRole('textbox', { name: 'Pagina 1' })).toHaveTextContent('!');
	});

	it('shows the text left on this device when the page changed elsewhere and lets the user drop it', async () => {
		mockServer(4);
		const left = draftFixture({ baseVersion: 2, content: doc('Scritta senza rete.') });
		renderPage(4, 1, [left]);
		const textbox = page.getByRole('textbox', { name: 'Pagina 1' });
		await expect.element(textbox).toHaveTextContent('Scritta senza rete.');

		await page.getByRole('button', { name: 'Usa la versione salvata' }).click();

		await expect.element(textbox).toHaveTextContent('Testo della pagina 1');
		await expect.element(page.getByText('Salvato', { exact: true })).toBeVisible();
	});

	it('takes the saved version after a conflict when asked to', async () => {
		mockServer(23);
		api.PUT.mockResolvedValueOnce({
			error: { title: 'CONFLICT', status: 409 },
			response: { status: 409 }
		});
		renderPage(23);

		await page.getByRole('textbox', { name: 'Pagina 1' }).click();
		await userEvent.keyboard('!');
		await expect
			.element(page.getByRole('alert'), { timeout: 4000 })
			.toHaveTextContent('modificata altrove');

		api.GET.mockImplementation(() =>
			Promise.resolve({
				data: {
					list: [{ id: 'p1', pageNumber: 1, content: doc('Scritto altrove'), version: 7 }],
					totalRows: 23
				}
			})
		);
		await page.getByRole('button', { name: 'Usa la versione salvata' }).click();

		await expect.element(page.getByText('Salvato', { exact: true })).toBeVisible();
		await expect
			.element(page.getByRole('textbox', { name: 'Pagina 1' }))
			.toHaveTextContent('Scritto altrove');
		expect(putCalls()).toHaveLength(1);
	});

	it('brings back in the page the text that was not saved', async () => {
		mockServer(23);
		renderPage(23, 1, [draftFixture({ content: doc('Scritta senza rete.') })]);

		await expect
			.element(page.getByRole('textbox', { name: 'Pagina 1' }))
			.toHaveTextContent('Scritta senza rete.');
		await expect.element(page.getByText(/Modifiche non salvate recuperate/)).toBeVisible();
	});

	describe('when automatic saving is off', () => {
		async function typeUnsaved(): Promise<void> {
			mockServer(23);
			preferences.value = { ...DEFAULT_PREFERENCES, pageTurn: false, autoSave: false };
			renderPage(23);
			await page.getByRole('textbox', { name: 'Pagina 1' }).click();
			await userEvent.keyboard('!');
			await expect.element(page.getByText('Non salvato', { exact: true })).toBeVisible();
			expect(putCalls()).toHaveLength(0);
		}

		it('saves with the button', async () => {
			await typeUnsaved();

			await page.getByRole('button', { name: 'Salva', exact: true }).click();

			await expect.element(page.getByText('Salvato', { exact: true })).toBeVisible();
			await expect.element(page.getByRole('button', { name: 'Salva', exact: true })).toBeDisabled();
			expect(putCalls()).toHaveLength(1);
		});

		it('saves with Ctrl+S', async () => {
			await typeUnsaved();

			await userEvent.keyboard('{Control>}s{/Control}');

			await expect.element(page.getByText('Salvato', { exact: true })).toBeVisible();
			expect(putCalls()).toHaveLength(1);
		});
	});

	it('moves the text to a new page when the page is full and follows it', async () => {
		mockServer(0);
		renderPage(0);

		await page.getByRole('textbox', { name: 'Pagina 1' }).click();
		await typeLines(numberedLines('riga', 17));

		await expect
			.element(page.getByRole('textbox', { name: 'Pagina 2' }))
			.toHaveTextContent('riga 16');
		await expect
			.element(page.getByRole('textbox', { name: 'Pagina 2' }))
			.toHaveTextContent('riga 17');
		await expect
			.element(page.getByRole('textbox', { name: 'Pagina 1' }))
			.not.toHaveTextContent('riga 16');
		await vi.waitFor(
			() => {
				expect(pagesSaved()).toEqual({ updated: 0, added: 2 });
			},
			{ timeout: 9000 }
		);
		expect(page.getByText('Pagina 2 aggiunta').elements()).toHaveLength(0);
		await expect.element(page.getByText('Pagine 1 e 2 di 2')).toBeVisible();
	});
});

describe('a blank page after a page that is not full', () => {
	function blankSecond(): void {
		const first = {
			id: 'p1',
			pageNumber: 1,
			content: doc('Testo'),
			version: 3
		};
		const second = {
			id: 'p2',
			pageNumber: 2,
			content: emptyDoc(),
			version: 3
		};
		api.GET.mockResolvedValue({ data: { list: [first, second], totalRows: 2 } });
		api.PUT.mockImplementation((_path: unknown, init: unknown) => {
			const id = (init as { params: { path: { id: string } } }).params.path.id;
			return Promise.resolve({
				data: { id, pageNumber: Number(id.slice(1)), content: {}, version: 4 }
			});
		});
		setPageUrl('http://localhost/diaries/d1?vista=1');
		render(Page, {
			data: { diary, character, initial: { pages: [first, second], totalPages: 2 }, spread: 1 },
			params: { diaryId: 'd1' }
		} as never);
	}

	it('cannot be written until the page before is complete, then it opens', async () => {
		blankSecond();

		await expect
			.element(page.getByRole('textbox', { name: 'Pagina 2' }))
			.toHaveAttribute('contenteditable', 'false');
		await page.getByRole('textbox', { name: 'Pagina 1' }).click();
		await moveCaret(page.getByRole('textbox', { name: 'Pagina 1' }), 'End');
		await typeLines(enteredLines('riga', 2, 14));
		await expect
			.element(page.getByRole('textbox', { name: 'Pagina 2' }))
			.toHaveAttribute('contenteditable', 'false');

		await userEvent.keyboard('{Enter}riga 15');

		await expect
			.element(page.getByRole('textbox', { name: 'Pagina 2' }))
			.toHaveAttribute('contenteditable', 'true');
	});
});

describe('blank pages', () => {
	it('removes a page that was emptied when the writer leaves it, and the next ones slide back', async () => {
		const list = ['p1', 'p2', 'p3', 'p4'];
		const texts = new Map(
			list.map((id, index) => [id, doc(`Testo della pagina ${String(index + 1)}`)])
		);
		const view = (number: number): SpreadData => ({
			totalPages: list.length,
			pages: list
				.map((id, index) => ({
					id,
					pageNumber: index + 1,
					content: required(texts.get(id), 'Testo'),
					version: 3
				}))
				.filter((item) => item.pageNumber === 2 * number - 1 || item.pageNumber === 2 * number)
		});
		api.GET.mockImplementation((_path: unknown, init: unknown) => {
			const number = Number((init as { params: { query: { page: string } } }).params.query.page);
			return Promise.resolve({ data: { list: view(number).pages, totalRows: list.length } });
		});
		api.PUT.mockImplementation((_path: unknown, init: unknown) => {
			const { params, body } = init as {
				params: { path: { id: string } };
				body: { content: JSONContent };
			};
			texts.set(params.path.id, body.content);
			return Promise.resolve({
				data: {
					id: params.path.id,
					pageNumber: list.indexOf(params.path.id) + 1,
					content: body.content,
					version: 4
				}
			});
		});
		api.DELETE.mockImplementation((_path: unknown, init: unknown) => {
			const id = (init as { params: { path: { id: string } } }).params.path.id;
			list.splice(list.indexOf(id), 1);
			return Promise.resolve({ response: { ok: true } });
		});
		setPageUrl('http://localhost/diaries/d1?vista=1');
		render(Page, {
			data: { diary, character, initial: view(1), spread: 1 },
			params: { diaryId: 'd1' }
		} as never);

		await page.getByRole('textbox', { name: 'Pagina 2' }).click();
		await userEvent.keyboard('{Control>}a{/Control}{Backspace}');
		await page.getByRole('button', { name: 'Pagine successive' }).click();

		await vi.waitFor(() => {
			expect(api.DELETE).toHaveBeenCalledTimes(1);
		});
		expect(page.getByText('Pagina vuota eliminata').elements()).toHaveLength(0);
		expect(api.DELETE).toHaveBeenCalledWith('/pages/{id}', { params: { path: { id: 'p2' } } });
		await expect
			.element(page.getByRole('textbox', { name: 'Pagina 2' }))
			.toHaveTextContent('Testo della pagina 3');
		await expect.element(page.getByText('Pagine 1 e 2 di 3')).toBeVisible();
	});
});

describe('overflow', () => {
	it('puts the text that does not fit in front of the next page when it already has text', async () => {
		mockServer(23);
		renderPage(23);

		await page.getByRole('textbox', { name: 'Pagina 1' }).click();
		await moveCaret(page.getByRole('textbox', { name: 'Pagina 1' }), 'End');
		await typeLines(enteredLines('nuova', 1, 16));

		await expect
			.element(page.getByRole('textbox', { name: 'Pagina 2' }))
			.toHaveTextContent('nuova 16');
		await expect
			.element(page.getByRole('textbox', { name: 'Pagina 2' }))
			.toHaveTextContent('Testo della pagina 2');
		await vi.waitFor(
			() => {
				expect(pagesSaved()).toEqual({ updated: 2, added: 0 });
			},
			{ timeout: 8000 }
		);
	});

	it('creates the next spread and turns the page to it when the right page is full', async () => {
		mockServer(2);
		preferences.value = { ...DEFAULT_PREFERENCES, pageTurn: true };
		renderPage(2);

		await page.getByRole('textbox', { name: 'Pagina 2' }).click();
		await moveCaret(page.getByRole('textbox', { name: 'Pagina 2' }), 'End');
		await typeLines(enteredLines('nuova', 1, 16));

		await expect.element(page.getByText('Pagina 3 di 3'), { timeout: 4000 }).toBeVisible();
		await expect
			.element(page.getByRole('textbox', { name: 'Pagina 3' }))
			.toHaveTextContent('nuova 15nuova 16');
		await vi.waitFor(() => {
			expect(document.activeElement).toBe(
				page.getByRole('textbox', { name: 'Pagina 3' }).element()
			);
		});
	});

	it('keeps the cursor where the user writes when the text below moves on', async () => {
		mockServer(23);
		renderPage(23);
		const first = page.getByRole('textbox', { name: 'Pagina 1' });
		await first.click();
		await moveCaret(first, 'End');
		await typeLines(enteredLines('nuova', 1, 14));
		await moveCaret(first, 'Home');

		await typeLines(['A{Enter}', 'B{Enter}', 'C']);

		await expect.element(first).toHaveFocus();
		await expect.element(first).toHaveTextContent(/^ABCTesto della pagina 1/);
		await expect
			.element(page.getByRole('textbox', { name: 'Pagina 2' }))
			.toHaveTextContent('nuova 13nuova 14Testo della pagina 2');
	});

	it('moves on the text that does not fit when a page crowded out of sight is opened', async () => {
		localStorage.setItem('lh.crowded:d1', '[3]');
		mockServer(4);
		const crowded: JSONContent = {
			type: 'doc',
			content: Array.from({ length: 17 }, (_, index) => ({
				type: 'paragraph',
				content: [{ type: 'text', text: `riga ${String(index + 1)}` }]
			}))
		};
		const initial = spreadOf(4, 2);
		setPageUrl('http://localhost/diaries/d1?vista=2');

		render(Page, {
			data: {
				diary,
				character,
				initial: {
					...initial,
					pages: initial.pages.map((entry) => ({
						...entry,
						content: { 3: crowded }[entry.pageNumber] ?? entry.content
					}))
				},
				spread: 2,
				drafts: [],
				bookmark: null
			},
			params: { diaryId: 'd1' }
		} as never);

		await expect
			.element(page.getByRole('textbox', { name: 'Pagina 4' }))
			.toHaveTextContent('riga 16riga 17Testo della pagina 4');
		await expect.element(page.getByRole('textbox', { name: 'Pagina 3' })).not.toHaveFocus();
		expect(localStorage.getItem('lh.crowded:d1')).toBeNull();
		await userEvent.keyboard('{Control>}s{/Control}');
		await expect.poll(() => api.PATCH.mock.calls.length).toBe(1);
		const { updated } = (api.PATCH.mock.calls[0]?.[1] as { body: PagesToSave }).body;
		expect(
			updated.map(({ content }) => JSON.stringify(content).split('riga 17').length - 1)
		).toEqual([0, 1]);
	});

	it('refuses the text that does not fit on the hundredth page', async () => {
		mockServer(100);
		renderPage(100, 50);

		await page.getByRole('textbox', { name: 'Pagina 100' }).click();
		await moveCaret(page.getByRole('textbox', { name: 'Pagina 100' }), 'End');
		await typeLines(enteredLines('ancora', 1, 16));

		await expect
			.element(page.getByText('Il diario è pieno: la pagina 100 non ha più spazio.'))
			.toBeVisible();
		expect(api.PATCH).not.toHaveBeenCalled();
		await expect.element(page.getByText('100 pagine scritte')).toBeVisible();
	});
});

describe('no room left', () => {
	const PAIR_FULL = 'Questa pagina e la successiva sono piene: togli qualcosa per scrivere ancora.';
	const CUT = 'Il testo incollato era troppo lungo: è stata inserita solo la parte che entrava.';

	const box = (number: number): ReturnType<typeof page.getByRole> =>
		page.getByRole('textbox', { name: `Pagina ${String(number)}`, exact: true });

	function lines(label: string, count: number): string[] {
		return Array.from({ length: count }, (_, index) => `${label} ${String(index + 1)}`);
	}

	function sheet(label: string, count = 15): JSONContent {
		return {
			type: 'doc',
			content: lines(label, count).map((text) => ({
				type: 'paragraph',
				content: [{ type: 'text', text }]
			}))
		};
	}

	function open(total: number, spread: number, contents: Record<number, JSONContent>): void {
		const textOf = (number: number): string | JSONContent =>
			contents[number] ?? `Testo ${String(number)}`;
		serveBook(api, total, textOf);
		setPageUrl(`http://localhost/diaries/d1?vista=${String(spread)}`);
		render(Page, {
			data: {
				diary,
				character,
				initial: spreadData(total, spread, textOf),
				spread,
				drafts: [],
				bookmark: null
			},
			params: { diaryId: 'd1' }
		} as never);
	}

	function shown(number: number): string[] {
		return [...box(number).element().querySelectorAll('p')].map((line) => line.textContent);
	}

	function paste(number: number, pasted: string[]): void {
		const data = new DataTransfer();
		data.setData('text/html', pasted.map((line) => `<p>${line}</p>`).join(''));
		box(number)
			.element()
			.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true }));
	}

	async function writeAt(number: number, key: 'Home' | 'End'): Promise<void> {
		await box(number).click();
		await moveCaret(box(number), key);
	}

	it('does not let write when this page and the next one are full', async () => {
		open(23, 1, { 1: sheet('uno'), 2: sheet('due') });
		await writeAt(1, 'Home');

		await userEvent.keyboard('{Enter}');

		await expect.element(page.getByText(PAIR_FULL)).toBeVisible();
		expect([shown(1), shown(2)]).toEqual([lines('uno', 15), lines('due', 15)]);
		await expect.element(box(1)).toHaveFocus();
		expect(api.PATCH).not.toHaveBeenCalled();
	});

	it('still lets correct a word that needs no more lines', async () => {
		open(23, 1, { 1: sheet('uno'), 2: sheet('due') });
		await writeAt(1, 'End');

		await userEvent.keyboard('!');

		expect(shown(1).at(-1)).toBe('uno 15!');
	});

	it('lets write until the last free line of the two pages is used', async () => {
		open(23, 1, { 1: sheet('uno'), 2: sheet('due', 14) });
		await writeAt(1, 'Home');
		await userEvent.keyboard('{Enter}');

		await userEvent.keyboard('{Enter}');

		await expect.element(page.getByText(PAIR_FULL)).toBeVisible();
		expect(shown(2)).toEqual(['uno 15', ...lines('due', 14)]);
		expect(shown(1)).toEqual(['', ...lines('uno', 14)]);
	});

	it('stops at the first letter that does not fit, without skipping some in the middle', async () => {
		open(23, 1, { 1: sheet('uno'), 2: sheet('due') });
		await writeAt(1, 'Home');
		const typed = 'parole in più su una pagina già piena di testo che non ci stanno ';

		await userEvent.keyboard(typed);

		await expect.element(page.getByText(PAIR_FULL)).toBeVisible();
		const kept = (shown(1)[0] ?? '').replace(/uno 1$/, '');
		expect(kept).not.toBe('');
		expect(typed.startsWith(kept)).toBe(true);
	});

	it('lets write again after something is taken away', async () => {
		open(23, 1, { 1: sheet('uno'), 2: sheet('due') });
		await writeAt(1, 'Home');
		await userEvent.keyboard('{Enter}');

		await userEvent.keyboard('{Delete}');
		await userEvent.keyboard('U');

		expect(shown(1)[0]).toBe('Uno 1');
	});

	it('lets write in another point of the page after a refusal', async () => {
		open(23, 1, { 1: sheet('uno'), 2: sheet('due') });
		await writeAt(1, 'Home');
		await userEvent.keyboard('{Enter}');

		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(() => caretLine(box(1))).toBe('uno 2');
		await userEvent.keyboard('X');

		expect(shown(1)[1]).toBe('Xuno 2');
	});

	it('keeps what can be undone after a refusal', async () => {
		open(23, 1, { 1: sheet('uno'), 2: sheet('due') });
		await writeAt(1, 'End');
		await userEvent.keyboard('!');
		await writeAt(1, 'Home');
		await userEvent.keyboard('{Enter}');

		await userEvent.keyboard('{Control>}z{/Control}');

		expect(shown(1)).toEqual(lines('uno', 15));
	});

	it('does not lose the line just moved when undoing on the page that received it', async () => {
		open(23, 1, { 1: sheet('uno') });
		await writeAt(1, 'End');
		await userEvent.keyboard(' con altre parole che non stanno più su questa riga');
		await expect.element(box(2)).toHaveFocus();

		await userEvent.keyboard('{Control>}z{/Control}');

		expect(shown(2)).toHaveLength(2);
	});

	it('looks at the next page on a phone too, where it is not shown', async () => {
		await page.viewport(390, 844);
		open(23, 1, { 1: sheet('uno'), 2: sheet('due') });
		await writeAt(1, 'Home');

		await userEvent.keyboard('{Enter}');

		await expect.element(page.getByText(PAIR_FULL)).toBeVisible();
		expect(shown(1)).toEqual(lines('uno', 15));
	});

	it('moves the line to the next page on a phone when it has room', async () => {
		await page.viewport(390, 844);
		open(23, 1, { 1: sheet('uno') });
		await writeAt(1, 'Home');

		await userEvent.keyboard('{Enter}');

		await vi.waitFor(
			() => {
				expect(pagesSaved()).toEqual({ updated: 2, added: 0 });
			},
			{ timeout: 4000 }
		);
		expect(shown(1)).toEqual(['', ...lines('uno', 14)]);
	});

	it('looks at the first page of the next two when writing on the right one', async () => {
		open(23, 1, { 2: sheet('due'), 3: sheet('tre') });
		await writeAt(2, 'Home');
		await vi.waitFor(() => {
			expect(api.GET).toHaveBeenCalled();
		});
		await settle();

		await userEvent.keyboard('{Enter}');

		await expect.element(page.getByText(PAIR_FULL)).toBeVisible();
		expect(shown(2)).toEqual(lines('due', 15));
	});

	it('does not write over a page that cannot be opened', async () => {
		open(23, 1, { 2: sheet('due') });
		api.GET.mockRejectedValue(new TypeError('Failed to fetch'));
		await writeAt(2, 'Home');

		await userEvent.keyboard('{Enter}');

		await expect.element(page.getByText(/La pagina 3 non è ancora aperta/)).toBeVisible();
		expect(shown(2)).toEqual(lines('due', 15));
	});

	it('does not lose the last line of page 99 when page 100 is full', async () => {
		open(100, 50, { 99: sheet('novantanove'), 100: sheet('cento') });
		await writeAt(99, 'Home');

		await userEvent.keyboard('{Enter}');

		await expect.element(page.getByText(PAIR_FULL)).toBeVisible();
		expect([shown(99), shown(100)]).toEqual([lines('novantanove', 15), lines('cento', 15)]);
	});

	it('lets take text away from a page that already had too much', async () => {
		open(23, 1, { 1: sheet('uno', 18), 2: sheet('due') });
		await writeAt(1, 'Home');

		await userEvent.keyboard('{Delete}');

		expect(shown(1)).toEqual(['no 1', ...lines('uno', 18).slice(1)]);
	});

	it('spreads a long pasted text over new pages and follows it', async () => {
		open(1, 1, { 1: sheet('prima', 1) });
		await writeAt(1, 'End');
		await userEvent.keyboard('{Enter}');

		paste(1, lines('incollata', 50));

		await expect.element(page.getByText('Pagine 3 e 4 di 4')).toBeVisible();
		await expect.element(box(4)).toHaveFocus();
		expect(shown(4)).toEqual(lines('incollata', 50).slice(44));
		await vi.waitFor(
			() => {
				expect(pagesSaved()).toEqual({ updated: 1, added: 3 });
			},
			{ timeout: 4000 }
		);
	});

	it('cuts only the pasted text, never what was already written', async () => {
		open(23, 1, { 1: sheet('uno', 10), 2: sheet('due', 10) });
		await writeAt(1, 'Home');

		paste(1, lines('incollata', 40));

		await expect.element(page.getByText(CUT)).toBeVisible();
		await vi.waitFor(() => {
			expect([...shown(1), ...shown(2)]).toHaveLength(30);
		});
		expect([...shown(1), ...shown(2)].join('|')).toMatch(
			/^incollata 1\|.*uno 1\|uno 2\|.*uno 10\|due 1\|.*due 10$/
		);
	});

	it('stops a pasted text at the hundredth page and says it was cut', async () => {
		open(99, 50, { 99: sheet('fine', 1) });
		await writeAt(99, 'End');
		await userEvent.keyboard('{Enter}');

		paste(99, lines('incollata', 60));

		await expect.element(page.getByText(CUT)).toBeVisible();
		await vi.waitFor(() => {
			expect([...shown(99), ...shown(100)]).toEqual(['fine 1', ...lines('incollata', 29)]);
		});
	});

	it('cuts a long pasted paragraph between two words', async () => {
		open(99, 50, { 99: sheet('fine', 1) });
		await writeAt(99, 'End');
		await userEvent.keyboard('{Enter}');

		paste(99, [lines('parola', 900).join(' ')]);

		await expect.element(page.getByText(CUT)).toBeVisible();
		await vi.waitFor(() => {
			expect(shown(100).at(-1)).toMatch(/(parola|parola \d+)\s?$/);
		});
	});

	it('pastes nothing when there is no room at all', async () => {
		open(23, 1, { 1: sheet('uno'), 2: sheet('due') });
		await writeAt(1, 'End');

		paste(1, lines('incollata', 5));

		expect([shown(1), shown(2)].flat().slice(-15)).toEqual(lines('due', 15));
		await expect.element(page.getByText(/sono piene|era troppo lungo/)).toBeVisible();
	});
});

describe('formatting bar', () => {
	it('lists every tool with at least 44 px to touch', async () => {
		mockServer(23);
		renderPage(23);
		await expect
			.element(page.getByRole('button', { name: 'Grassetto', exact: true }))
			.toBeVisible();

		const names = [
			'H1 - Titolo 1',
			'H2 - Titolo 2',
			'Grassetto',
			'Corsivo',
			'Sottolineato',
			'Elenco puntato',
			'Elenco numerato',
			'Citazione',
			'Allinea a sinistra',
			'Centra',
			'Allinea a destra',
			'Linea di separazione',
			'Annulla',
			'Ripeti'
		];
		const boxes = names.map((name) =>
			page.getByRole('button', { name, exact: true }).element().getBoundingClientRect()
		);

		expect(Math.min(...boxes.flatMap((box) => [box.width, box.height]))).toBeGreaterThanOrEqual(44);
	});

	it('toggles bold on the page being written and shows it pressed', async () => {
		mockServer(23);
		renderPage(23);

		await page.getByRole('textbox', { name: 'Pagina 1' }).click();
		await page.getByRole('button', { name: 'Grassetto' }).click();
		await userEvent.keyboard('forte');

		await expect
			.element(page.getByRole('button', { name: 'Grassetto' }))
			.toHaveAttribute('aria-pressed', 'true');
		expect(
			page.getByRole('textbox', { name: 'Pagina 1' }).element().querySelector('strong')?.textContent
		).toBe('forte');
	});

	it('titles only the words written while the tool is on', async () => {
		mockServer(23);
		renderPage(23);

		const textbox = page.getByRole('textbox', { name: 'Pagina 1' });
		await textbox.click();
		await moveCaret(textbox, 'End');
		await userEvent.keyboard(' ');
		await page.getByRole('button', { name: 'Titolo 2' }).click();
		await userEvent.keyboard('grande');
		await page.getByRole('button', { name: 'Titolo 2' }).click();
		await userEvent.keyboard(' piccolo');

		const titles = Array.from(textbox.element().querySelectorAll('[data-title]')).map(
			(node) => node.textContent
		);
		expect(titles).toEqual(['grande']);
		expect(textbox.element().querySelectorAll('h1, h2')).toHaveLength(0);
	});

	it('goes back to the end of the page before when backspace is pressed at the start of a page', async () => {
		mockServer(23);
		renderPage(23);

		await page.getByRole('textbox', { name: 'Pagina 2' }).click();
		await moveCaret(page.getByRole('textbox', { name: 'Pagina 2' }), 'Home');
		await userEvent.keyboard('{Backspace}');
		await expect.element(page.getByRole('textbox', { name: 'Pagina 1' })).toHaveFocus();
		await userEvent.keyboard('X');

		await expect
			.element(page.getByRole('textbox', { name: 'Pagina 1' }))
			.toHaveTextContent(/Testo della pagina 1.*X$/);
		await expect
			.element(page.getByRole('textbox', { name: 'Pagina 2' }))
			.toHaveTextContent('Testo della pagina 2');
	});

	it('disables undo until something is written', async () => {
		mockServer(23);
		renderPage(23);

		await expect.element(page.getByRole('button', { name: 'Annulla' })).toBeDisabled();
		await page.getByRole('textbox', { name: 'Pagina 1' }).click();
		await userEvent.keyboard('x');
		await expect.element(page.getByRole('button', { name: 'Annulla' })).toBeEnabled();
	});

	it('does not take the focus away from the page when a tool is pressed', async () => {
		mockServer(23);
		renderPage(23);

		await page.getByRole('textbox', { name: 'Pagina 2' }).click();
		await page.getByRole('button', { name: 'Corsivo' }).click();

		expect(document.activeElement).toBe(page.getByRole('textbox', { name: 'Pagina 2' }).element());
	});
});

describe('delete page', () => {
	function serveList(items: string[]): { ids: () => string[] } {
		const list = items.map((text, index) => ({ id: `p${String(index + 1)}`, text }));
		api.GET.mockImplementation((_path: unknown, init: unknown) => {
			const view = Number((init as { params: { query: { page: string } } }).params.query.page);
			const pages = list
				.map((item, index) => ({
					id: item.id,
					pageNumber: index + 1,
					content: doc(item.text),
					version: 3
				}))
				.filter((item) => item.pageNumber === 2 * view - 1 || item.pageNumber === 2 * view);
			return Promise.resolve({ data: { list: pages, totalRows: list.length } });
		});
		api.DELETE.mockImplementation((_path: unknown, init: unknown) => {
			const id = (init as { params: { path: { id: string } } }).params.path.id;
			list.splice(
				list.findIndex((item) => item.id === id),
				1
			);
			return Promise.resolve({ response: { ok: true } });
		});
		return { ids: () => list.map((item) => item.id) };
	}

	function renderList(items: string[]): { ids: () => string[] } {
		const server = serveList(items);
		setPageUrl('http://localhost/diaries/d1?vista=1');
		const data = spreadOf(items.length, 1);
		data.pages = data.pages.map((item, index) => ({
			...item,
			content: doc(items[index] ?? '')
		}));
		render(Page, {
			data: { diary, character, initial: data, spread: 1, drafts: [] },
			params: { diaryId: 'd1' }
		} as never);
		return server;
	}

	it('asks before deleting the page from a phone, with a trash of at least 44 px', async () => {
		await page.viewport(390, 844);
		renderList(['uno', 'due', 'tre']);
		await expect.element(page.getByRole('textbox', { name: 'Pagina 1' })).toBeVisible();

		const trash = page.getByRole('button', { name: 'Elimina la pagina 1' });
		await expect.element(trash).toBeVisible();
		const box = trash.element().getBoundingClientRect();

		await trash.click();

		expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
		await expect
			.element(page.getByRole('heading', { name: 'Eliminare la pagina 1?' }))
			.toBeVisible();
	});

	it('has no trash button on a page that does not exist yet', async () => {
		renderList(['uno']);
		await expect.element(page.getByRole('textbox', { name: 'Pagina 1' })).toBeVisible();

		await expect.element(page.getByRole('button', { name: 'Elimina la pagina 1' })).toBeVisible();
		await expect
			.element(page.getByRole('button', { name: 'Elimina la pagina 2' }))
			.not.toBeInTheDocument();
	});

	it('warns that the text of the page is lost before doing anything', async () => {
		renderList(['uno', 'due', 'tre']);
		await expect.element(page.getByRole('textbox', { name: 'Pagina 2' })).toBeVisible();

		await page.getByRole('button', { name: 'Elimina la pagina 2' }).click();

		await expect
			.element(page.getByRole('heading', { name: 'Eliminare la pagina 2?' }))
			.toBeVisible();
		await expect.element(page.getByText('tutto il testo scritto in questa pagina.')).toBeVisible();
		await expect
			.element(page.getByText('Non si può annullare e non c’è modo di recuperare i dati.'))
			.toBeVisible();
		expect(api.DELETE).not.toHaveBeenCalled();
	});

	it('keeps the page when cancelled', async () => {
		renderList(['uno', 'due', 'tre']);
		await expect.element(page.getByRole('textbox', { name: 'Pagina 2' })).toBeVisible();
		await page.getByRole('button', { name: 'Elimina la pagina 2' }).click();

		await page.getByRole('dialog').getByRole('button', { name: 'Annulla' }).click();

		await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
		expect(api.DELETE).not.toHaveBeenCalled();
	});

	it('deletes the page and the next ones slide back into the view', async () => {
		const server = renderList(['uno', 'due', 'tre']);
		await expect.element(page.getByRole('textbox', { name: 'Pagina 2' })).toBeVisible();
		await page.getByRole('button', { name: 'Elimina la pagina 2' }).click();

		await page.getByRole('button', { name: 'Elimina per sempre' }).click();

		await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
		expect(api.DELETE.mock.calls[0]?.[0]).toBe('/pages/{id}');
		expect(server.ids()).toEqual(['p1', 'p3']);
		await expect.element(page.getByRole('textbox', { name: 'Pagina 2' })).toHaveTextContent('tre');
		await expect.element(page.getByRole('textbox', { name: 'Pagina 1' })).toHaveTextContent('uno');
	});

	it('follows the view of the address after a pending deletion has finished', async () => {
		const server = renderList(['uno', 'due', 'tre', 'quattro', 'cinque', 'sei', 'sette']);
		const remove = api.DELETE.getMockImplementation();
		let release: () => void = () => undefined;
		api.DELETE.mockImplementation(
			(path: unknown, init: unknown) =>
				new Promise((resolve) => {
					release = () => {
						resolve(remove?.(path, init));
					};
				})
		);
		await expect.element(page.getByRole('textbox', { name: 'Pagina 2' })).toBeVisible();
		await page.getByRole('button', { name: 'Elimina la pagina 2' }).click();
		await page.getByRole('button', { name: 'Elimina per sempre' }).click();
		await vi.waitFor(() => {
			expect(api.DELETE).toHaveBeenCalledTimes(1);
		});

		setPageUrl('http://localhost/diaries/d1?vista=3');
		await settle();
		release();

		await expect.element(page.getByRole('textbox', { name: 'Pagina 5' })).toHaveTextContent('sei');
		expect(server.ids()).toEqual(['p1', 'p3', 'p4', 'p5', 'p6', 'p7']);
	});

	it('stays open with the problem when the server refuses', async () => {
		renderList(['uno', 'due']);
		api.DELETE.mockResolvedValue({ error: { status: 500 }, response: { ok: false } });
		await expect.element(page.getByRole('textbox', { name: 'Pagina 2' })).toBeVisible();
		await page.getByRole('button', { name: 'Elimina la pagina 2' }).click();

		await page.getByRole('button', { name: 'Elimina per sempre' }).click();

		await expect.element(page.getByRole('alert')).toBeVisible();
		await expect.element(page.getByRole('dialog')).toBeVisible();
		await expect.element(page.getByRole('textbox', { name: 'Pagina 2' })).toHaveTextContent('due');
	});
});

describe('edit the open diary', () => {
	function serveDiary(answer: unknown): void {
		const pages = api.GET.getMockImplementation() as Call;
		api.GET.mockImplementation((path: unknown, init: unknown) =>
			path === '/diaries/{id}' ? Promise.resolve(answer) : pages(path, init)
		);
	}

	async function rename(): Promise<void> {
		await page.getByRole('button', { name: 'Modifica il diario' }).click();
		await page.getByRole('textbox', { name: 'Titolo *' }).fill('Cronache nuove');
	}

	async function save(): Promise<void> {
		await page.getByRole('button', { name: 'Salva le modifiche' }).click();
	}

	const renamed = { ...diary, title: 'Cronache nuove' };

	it('shows the new title and says the diary was updated', async () => {
		mockServer(4);
		serveDiary({ data: renamed });
		api.PUT.mockResolvedValue({ data: renamed });
		renderPage(4);
		await rename();

		await save();

		await expect.element(page.getByText('Cronache nuove è stato aggiornato.')).toBeVisible();
		await expect
			.element(page.getByRole('heading', { level: 1 }))
			.toHaveTextContent('Cronache nuove');
		await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
	});

	it('shows the new title even when the diary cannot be read again', async () => {
		mockServer(4);
		serveDiary({ error: { status: 500 } });
		api.PUT.mockResolvedValue({ data: renamed });
		renderPage(4);
		await rename();

		await save();

		await expect
			.element(page.getByRole('heading', { level: 1 }))
			.toHaveTextContent('Cronache nuove');
	});

	it('says the cover did not change when only the cover is refused', async () => {
		mockServer(4);
		serveDiary({ data: renamed });
		api.PUT.mockImplementation(
			answerByPath(
				{
					'/diaries/{id}/cover': {
						error: { title: 'Immagine rovinata', status: 400 },
						response: { ok: false, status: 400 }
					}
				},
				{ data: renamed }
			)
		);
		renderPage(4);
		await rename();
		await chooseAndCrop(await samplePng('copertina.png'));

		await save();

		await expect
			.element(page.getByText(/è stato salvato, ma la copertina non è cambiata: Immagine rovinata/))
			.toBeVisible();
	});
});

describe('delete the open diary', () => {
	async function writeAndAskToDelete(): Promise<void> {
		mockServer(4);
		preferences.value = { ...DEFAULT_PREFERENCES, pageTurn: false, autoSave: false };
		renderPage(4);
		await page.getByRole('textbox', { name: 'Pagina 1' }).click();
		await userEvent.keyboard('!');
		await page.getByRole('button', { name: 'Elimina il diario' }).click();
	}

	it('deletes it, drops the unsaved text and goes back to the character', async () => {
		api.DELETE.mockResolvedValue({ response: { ok: true } });
		await writeAndAskToDelete();

		await page.getByRole('button', { name: 'Elimina per sempre' }).click();

		await expect
			.poll(() => navigation.goto.mock.calls.map((call) => call[0]))
			.toContain('/characters/c1');
		expect(api.DELETE.mock.calls).toEqual([['/diaries/{id}', { params: { path: { id: 'd1' } } }]]);
		expect(putCalls()).toHaveLength(0);
	});

	it('stays on the diary with its text when the server refuses', async () => {
		api.DELETE.mockResolvedValue({
			error: { title: 'Errore', status: 500 },
			response: { ok: false, status: 500 }
		});
		await writeAndAskToDelete();

		await page.getByRole('button', { name: 'Elimina per sempre' }).click();

		await expect.element(page.getByRole('dialog').getByRole('alert')).toBeVisible();
		await page.getByRole('button', { name: 'Annulla', exact: true }).last().click();
		await expect.element(page.getByRole('textbox', { name: 'Pagina 1' })).toHaveTextContent('!');
		expect(navigation.goto.mock.calls.map((call) => call[0])).not.toContain('/characters/c1');
	});
});

describe('every screen', () => {
	for (const width of [320, 390, 768, 1280, 3440]) {
		it(`has no horizontal scroll at ${String(width)} px`, async () => {
			await page.viewport(width, 900);
			mockServer(23);
			renderPage(23);

			await expect.element(page.getByRole('textbox', { name: 'Pagina 1' })).toBeVisible();
			expect(document.documentElement.scrollWidth - document.documentElement.clientWidth).toBe(0);
		});
	}

	it('shows one page on a phone and two on a computer', async () => {
		await page.viewport(390, 900);
		mockServer(23);
		renderPage(23);

		await expect.element(page.getByText('Pagina 1 di 23')).toBeVisible();
		expect(page.getByRole('textbox', { name: /^Pagina \d+$/ }).elements()).toHaveLength(1);
	});

	it('reaches the next page one at a time on a phone', async () => {
		await page.viewport(390, 900);
		mockServer(23);
		renderPage(23);

		await page.getByRole('button', { name: 'Pagine successive' }).click();
		await expect.element(page.getByText('Pagina 2 di 23')).toBeVisible();
		await expect
			.element(page.getByRole('textbox', { name: 'Pagina 2' }))
			.toHaveTextContent('Testo della pagina 2');
	});

	it('moves the bar one page at a time on a phone and by spreads on a computer', async () => {
		await page.viewport(390, 900);
		mockServer(23);
		renderPage(23);

		const slider = page.getByRole('slider', { name: 'Sfoglia le pagine' });
		await expect.element(slider).toHaveAttribute('max', '23');
		slider.element().focus();
		await userEvent.keyboard('{ArrowRight}');
		await expect.element(page.getByText('Pagina 2 di 23')).toBeVisible();
	});

	it('keeps the corners of a phone at least 44 px wide', async () => {
		await page.viewport(390, 900);
		mockServer(23);
		renderPage(23, 2);

		const boxes = ['Pagine precedenti', 'Pagine successive'].map((name) =>
			page.getByRole('button', { name }).element().getBoundingClientRect()
		);

		expect(Math.min(...boxes.flatMap((box) => [box.width, box.height]))).toBeGreaterThanOrEqual(44);
	});
});

describe('blank content', () => {
	it('treats a stored empty document as a blank page', async () => {
		mockServer(2);
		api.GET.mockResolvedValue({
			data: {
				list: [
					{ id: 'p1', pageNumber: 1, content: doc('Uno') },
					{ id: 'p2', pageNumber: 2, content: emptyDoc() }
				],
				totalRows: 2
			}
		});
		renderPage(2);

		await expect.element(page.getByRole('textbox', { name: 'Pagina 2' })).toBeVisible();
	});
});

describe('leaving the page', () => {
	interface Navigation {
		type: string;
		cancel: () => void;
	}

	function navigate(type: string): ReturnType<typeof vi.fn<() => void>> {
		const cancel = vi.fn<() => void>();
		const guard = navigation.beforeNavigate.mock.calls.at(-1)?.[0] as
			((navigation: Navigation) => void) | undefined;
		guard?.({ type, cancel });
		return cancel;
	}

	async function saveNow(): Promise<void> {
		await page.getByRole('button', { name: 'Salva', exact: true }).click();
	}

	it('asks the browser to confirm closing the tab only while there is unsaved text', async () => {
		mockServer(23);
		renderPage(23);
		await page.getByRole('textbox', { name: 'Pagina 1' }).click();
		await userEvent.keyboard('!');
		const event = new Event('beforeunload', { cancelable: true });

		window.dispatchEvent(event);

		expect(event.defaultPrevented).toBe(true);
	});

	it('lets the browser close the tab when everything is saved', async () => {
		mockServer(23);
		renderPage(23);
		await expect.element(page.getByText('Salvato', { exact: true })).toBeVisible();
		const event = new Event('beforeunload', { cancelable: true });

		window.dispatchEvent(event);

		expect(event.defaultPrevented).toBe(false);
	});

	it('saves the page when the tab goes to the background', async () => {
		mockServer(23);
		renderPage(23);
		await page.getByRole('textbox', { name: 'Pagina 1' }).click();
		await userEvent.keyboard('!');
		Object.defineProperty(document, 'visibilityState', {
			configurable: true,
			get: () => 'hidden'
		});

		document.dispatchEvent(new Event('visibilitychange'));

		await vi.waitFor(() => {
			expect(putCalls()).toHaveLength(1);
		});
	});

	it('does not save when the tab becomes visible again', async () => {
		mockServer(23);
		renderPage(23);
		await page.getByRole('textbox', { name: 'Pagina 1' }).click();
		await userEvent.keyboard('!');

		document.dispatchEvent(new Event('visibilitychange'));
		await settle();

		expect(putCalls()).toHaveLength(0);
	});

	it('cancels a link navigation while a save failure is shown', async () => {
		mockServer(23);
		api.PUT.mockResolvedValue({ error: { title: 'Rete assente' }, response: { status: 500 } });
		renderPage(23);
		await page.getByRole('textbox', { name: 'Pagina 1' }).click();
		await userEvent.keyboard('!');
		await saveNow();
		await expect
			.element(page.getByRole('alert'))
			.toHaveTextContent('La pagina 1 non è stata salvata');

		const cancel = navigate('link');

		expect(cancel).toHaveBeenCalledOnce();
	});

	it('cancels a link navigation while a conflict is shown', async () => {
		mockServer(23);
		api.PUT.mockResolvedValue({
			error: { title: 'CONFLICT', status: 409 },
			response: { status: 409 }
		});
		renderPage(23);
		await page.getByRole('textbox', { name: 'Pagina 1' }).click();
		await userEvent.keyboard('!');
		await saveNow();
		await expect.element(page.getByRole('alert')).toHaveTextContent('modificata altrove');

		const cancel = navigate('link');

		expect(cancel).toHaveBeenCalledOnce();
	});

	it('lets the back button work even while a save failure is shown', async () => {
		mockServer(23);
		api.PUT.mockResolvedValue({ error: { title: 'Rete assente' }, response: { status: 500 } });
		renderPage(23);
		await page.getByRole('textbox', { name: 'Pagina 1' }).click();
		await userEvent.keyboard('!');
		await saveNow();
		await expect
			.element(page.getByRole('alert'))
			.toHaveTextContent('La pagina 1 non è stata salvata');

		const cancel = navigate('popstate');

		expect(cancel).not.toHaveBeenCalled();
	});

	it('cancels a link navigation while the overflow of a page is held back', async () => {
		mockServer(23);
		api.GET.mockRejectedValue(new TypeError('Failed to fetch'));
		renderPage(23, 1, [
			draftFixture({
				page: 2,
				pageId: 'p2',
				baseVersion: 3,
				content: doc('accorciata'),
				tied: true,
				overflow: [doc('avanzo')]
			})
		]);
		await expect.element(page.getByText(/Impossibile aprire la pagina 3/)).toBeVisible();

		const cancel = navigate('link');

		expect(cancel).toHaveBeenCalledOnce();
	});

	it('saves the pending text before the app leaves for another page', async () => {
		mockServer(23);
		preferences.value = { ...DEFAULT_PREFERENCES, pageTurn: false, autoSave: false };
		renderPage(23);
		await page.getByRole('textbox', { name: 'Pagina 1' }).click();
		await userEvent.keyboard('!');
		await expect.element(page.getByText('Non salvato', { exact: true })).toBeVisible();
		const leaving = navigation.onNavigate.mock.calls.at(-1)?.[0] as
			(() => Promise<void>) | undefined;

		await required(leaving)();

		expect(JSON.stringify(putCalls()[0]?.[1])).toContain('Testo della pagina 1!');
	});

	it('lets a link navigation go through when everything is saved', async () => {
		mockServer(23);
		renderPage(23);
		await expect.element(page.getByText('Salvato', { exact: true })).toBeVisible();

		const cancel = navigate('link');

		expect(cancel).not.toHaveBeenCalled();
	});
});

describe('bookmark', () => {
	const marked: Bookmark = { pageId: 'p3', pageNumber: 3 };

	function ribbon(number: number): ReturnType<typeof page.getByRole> {
		return page.getByRole('button', { name: `Segnalibro, pagina ${String(number)}` });
	}

	it('puts a ribbon on each written page of the spread, not pressed', async () => {
		mockServer(4);
		renderPage(4);
		await expect.element(page.getByRole('textbox', { name: 'Pagina 1' })).toBeVisible();

		await expect.element(ribbon(1)).toHaveAttribute('aria-pressed', 'false');
		await expect.element(ribbon(2)).toHaveAttribute('aria-pressed', 'false');
	});

	it('has no ribbon on a page that does not exist yet', async () => {
		mockServer(1);
		renderPage(1);
		await expect.element(page.getByRole('textbox', { name: 'Pagina 1' })).toBeVisible();

		await expect.element(ribbon(1)).toBeVisible();
		await expect.element(ribbon(2)).not.toBeInTheDocument();
	});

	it('shows pressed the ribbon of the bookmarked page', async () => {
		mockServer(6);
		renderPage(6, 2, [], marked);
		await expect.element(page.getByRole('textbox', { name: 'Pagina 3' })).toBeVisible();

		await expect.element(ribbon(3)).toHaveAttribute('aria-pressed', 'true');
		await expect.element(ribbon(4)).toHaveAttribute('aria-pressed', 'false');
	});

	it('keeps at least 44 px to touch', async () => {
		mockServer(4);
		renderPage(4);
		await expect.element(ribbon(2)).toBeVisible();

		const box = ribbon(2).element().getBoundingClientRect();

		expect(box.width).toBeGreaterThanOrEqual(44);
		expect(box.height).toBeGreaterThanOrEqual(44);
	});

	it('marks the page when the ribbon is pressed', async () => {
		mockServer(4);
		api.PUT.mockResolvedValue({ data: { pageId: 'p2', pageNumber: 2 } });
		renderPage(4);
		await expect.element(ribbon(2)).toBeVisible();

		await ribbon(2).click();

		await expect.element(ribbon(2)).toHaveAttribute('aria-pressed', 'true');
		expect(api.PUT).toHaveBeenCalledWith('/diaries/{id}/bookmark', {
			params: { path: { id: 'd1' } },
			body: { pageId: 'p2' }
		});
	});

	it('moves the bookmark from the page that had it', async () => {
		mockServer(6);
		api.PUT.mockResolvedValue({ data: { pageId: 'p4', pageNumber: 4 } });
		renderPage(6, 2, [], marked);
		await expect.element(ribbon(4)).toBeVisible();

		await ribbon(4).click();

		await expect.element(ribbon(4)).toHaveAttribute('aria-pressed', 'true');
		await expect.element(ribbon(3)).toHaveAttribute('aria-pressed', 'false');
	});

	it('takes the bookmark off when the pressed ribbon is pressed again', async () => {
		mockServer(6);
		api.DELETE.mockResolvedValue({ response: { ok: true } });
		renderPage(6, 2, [], marked);
		await expect.element(ribbon(3)).toBeVisible();

		await ribbon(3).click();

		await expect.element(ribbon(3)).toHaveAttribute('aria-pressed', 'false');
		expect(api.DELETE).toHaveBeenCalledWith('/diaries/{id}/bookmark', {
			params: { path: { id: 'd1' } }
		});
	});

	it('says what went wrong and keeps the ribbon as it was when the server refuses', async () => {
		mockServer(4);
		api.PUT.mockResolvedValue({
			error: { status: 404, title: 'NOT_FOUND', violations: [{ message: 'Page not found' }] },
			response: { ok: false }
		});
		renderPage(4);
		await expect.element(ribbon(2)).toBeVisible();

		await ribbon(2).click();

		await expect.element(page.getByText('Pagina non trovata')).toBeVisible();
		await expect.element(ribbon(2)).toHaveAttribute('aria-pressed', 'false');
	});

	it('is on the page too on a phone', async () => {
		await page.viewport(390, 844);
		mockServer(4);
		renderPage(4);
		await expect.element(page.getByRole('textbox', { name: 'Pagina 1' })).toBeVisible();

		await expect.element(ribbon(1)).toBeVisible();
		await expect.element(ribbon(2)).not.toBeInTheDocument();
	});
});

describe('anchor of the tutorial on a saved page', () => {
	it('appears only once the first page that was written is saved', async () => {
		mockServer(0);
		renderPage(0);
		const saved = (): Element | null => document.querySelector('[data-tour~="page-saved"]');
		await page.getByRole('textbox', { name: 'Pagina 1' }).click();
		await userEvent.keyboard('Primo giorno');
		await expect.element(page.getByRole('button', { name: 'Segnalibro, pagina 1' })).toBeVisible();
		expect(saved()).toBeNull();

		await page.getByRole('button', { name: 'Salva', exact: true }).click();

		await expect.poll(saved).not.toBeNull();
	});
});

describe('keywords of the diary', () => {
	const KEYWORDS_PATH = '/diaries/{diaryId}/keywords';

	function answerKeywords(answer: unknown): void {
		const pages = api.GET.getMockImplementation() as Call;
		api.GET.mockImplementation((path: unknown, init: unknown) =>
			path === KEYWORDS_PATH ? Promise.resolve(answer) : pages(path, init)
		);
	}

	function serveKeywords(list: { keyword: string; pageNumbers: number[] }[]): void {
		answerKeywords({ data: { list, totalRows: list.length, totalPages: 1, page: 1 } });
	}

	function keywordCalls(): unknown[][] {
		return api.GET.mock.calls.filter((call: unknown[]) => call[0] === KEYWORDS_PATH);
	}

	async function openKeywords(): Promise<void> {
		await page.getByRole('button', { name: /^Parole chiave del diario/ }).click();
	}

	function pageOf(keyword: string, number: number): ReturnType<typeof page.getByRole> {
		return page.getByRole('button', {
			name: `${keyword}, vai alla pagina ${String(number)}`,
			exact: true
		});
	}

	it('starts closed with the count and opens one keyword per line', async () => {
		mockServer(23);
		serveKeywords([
			{ keyword: '5 marzo 1999', pageNumbers: [12] },
			{ keyword: 'Bree', pageNumbers: [3, 7] }
		]);
		renderPage(23);
		await expect
			.element(page.getByRole('button', { name: 'Parole chiave del diario (2)' }))
			.toHaveAttribute('aria-expanded', 'false');
		expect(pageOf('Bree', 3).elements()).toHaveLength(0);

		await openKeywords();

		await expect.element(pageOf('5 marzo 1999', 12)).toBeVisible();
		await expect.element(pageOf('Bree', 7)).toBeVisible();
		expect(pageOf('Bree', 3).element().getBoundingClientRect().top).toBeGreaterThanOrEqual(
			pageOf('5 marzo 1999', 12).element().getBoundingClientRect().bottom
		);
	});

	it('goes to the page that is pressed and stays open', async () => {
		mockServer(23);
		serveKeywords([{ keyword: 'Bree', pageNumbers: [3, 7] }]);
		renderPage(23);
		await openKeywords();

		await pageOf('Bree', 7).click();

		await expect.element(page.getByText('Pagine 7 e 8 di 23')).toBeVisible();
		await expect.element(pageOf('Bree', 3)).toBeVisible();
	});

	it('searches among the keywords of the open diary only', async () => {
		mockServer(4);
		serveKeywords([{ keyword: 'Bree', pageNumbers: [3] }]);
		renderPage(4);
		await openKeywords();
		await expect.element(pageOf('Bree', 3)).toBeVisible();
		serveKeywords([]);

		await page.getByRole('searchbox', { name: 'Cerca in questo diario' }).fill('drago');

		await expect
			.element(page.getByText('Nessuna parola chiave di questo diario contiene «drago».'))
			.toBeVisible();
		expect(keywordCalls().at(-1)?.[1]).toEqual({
			params: { path: { diaryId: 'd1' }, query: { page: 1, size: 50, keyword: 'drago' } }
		});
		await expect
			.element(page.getByRole('button', { name: 'Parole chiave del diario (1)' }))
			.toBeVisible();
	});

	it('says there are no keywords yet', async () => {
		mockServer(4);
		serveKeywords([]);
		renderPage(4);

		await openKeywords();

		await expect.element(page.getByText(/Nessuna parola chiave ancora/)).toBeVisible();
	});

	it('shows the problem and a retry when the keywords cannot be read', async () => {
		mockServer(4);
		answerKeywords({ error: { status: 500 } });
		renderPage(4);

		await openKeywords();

		await expect.element(page.getByRole('button', { name: 'Riprova', exact: true })).toBeVisible();
	});

	it('keeps the keywords already shown, with the problem, when more cannot be loaded', async () => {
		mockServer(4);
		answerKeywords({
			data: {
				list: [{ keyword: 'Bree', pageNumbers: [3] }],
				totalRows: 60,
				totalPages: 2,
				page: 1
			}
		});
		renderPage(4);
		await openKeywords();
		const more = page.getByRole('button', { name: 'Mostra altre parole chiave' });
		await expect.element(more).toBeVisible();
		answerKeywords({ error: { title: 'Server in pausa', status: 500 } });

		await more.click();

		await expect.element(page.getByText('Server in pausa')).toBeVisible();
		await expect.element(pageOf('Bree', 3)).toBeVisible();
	});

	it('reads the keywords again only after saving a page whose keywords changed', async () => {
		mockServer(4);
		serveKeywords([]);
		renderPage(4);
		await expect
			.element(page.getByRole('button', { name: 'Parole chiave del diario (0)' }))
			.toBeVisible();
		const before = keywordCalls().length;
		await page.getByRole('textbox', { name: 'Pagina 1' }).click();
		await userEvent.keyboard('Ciao ');
		await page.getByRole('button', { name: 'Salva', exact: true }).click();
		await expect.element(page.getByText('Salvato', { exact: true })).toBeVisible();
		expect(keywordCalls()).toHaveLength(before);
		serveKeywords([{ keyword: 'Testo', pageNumbers: [1] }]);

		await userEvent.dblClick(page.getByText(/Testo della pagina 1/));
		await page.getByRole('button', { name: 'Segna come parola chiave' }).click();
		await openKeywords();

		await expect.element(pageOf('Testo', 1)).toBeVisible();
	});

	it('keeps a long keyword on many pages within the width of a phone', async () => {
		await page.viewport(360, 740);
		mockServer(4);
		serveKeywords([
			{ keyword: 'lunghissima'.repeat(9), pageNumbers: Array.from({ length: 30 }, (_, i) => i + 1) }
		]);
		renderPage(4);

		await openKeywords();

		await expect.element(pageOf('lunghissima'.repeat(9), 1)).toBeVisible();
		expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(360);
	});
});
