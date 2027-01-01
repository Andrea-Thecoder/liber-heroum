import { page } from 'vitest/browser';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import '../../../routes/layout.css';
import {
	characterFixture,
	diaryFixture,
	serveBook,
	spreadData,
	type ApiCall
} from '#lib/book/test-support.js';

const { api, state } = vi.hoisted(() => ({
	api: {
		GET: vi.fn<ApiCall>(),
		PUT: vi.fn<ApiCall>(),
		POST: vi.fn<ApiCall>(),
		PATCH: vi.fn<ApiCall>()
	},
	state: { page: { url: new URL('http://localhost/diaries/d1') } }
}));

vi.mock('#lib/api/index.js', () => ({ getApi: () => api }));
vi.mock('$app/state', () => state);
vi.mock('$app/navigation', () => ({
	afterNavigate: vi.fn(),
	beforeNavigate: vi.fn(),
	onNavigate: vi.fn(),
	goto: vi.fn(() => Promise.resolve())
}));

import DiaryScreen from './DiaryScreen.svelte';

function open(address: string): void {
	state.page.url = new URL(address, 'http://localhost');
	serveBook(api, 8);
	render(DiaryScreen, {
		diary: diaryFixture,
		character: characterFixture,
		initial: spreadData(8, 4),
		spread: 4
	} as never);
}

describe('diary screen, keywords', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('opens on a phone the very page found, not the first of the two', async () => {
		await page.viewport(390, 844);

		open('/diaries/d1?vista=4&pagina=8');

		await expect.element(page.getByText('Pagina 8 di 8').first()).toBeVisible();
	});

	it('explains what to do when the button is pressed without a selection', async () => {
		await page.viewport(1280, 900);
		open('/diaries/d1?vista=4');

		await page.getByRole('button', { name: 'Segna come parola chiave' }).click();

		await expect.element(page.getByText('Seleziona prima il testo da segnare')).toBeVisible();
	});
});
