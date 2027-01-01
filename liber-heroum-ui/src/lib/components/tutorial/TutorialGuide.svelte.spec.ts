import { page, userEvent } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import '../../../routes/layout.css';

const { api } = vi.hoisted(() => ({
	api: { PATCH: vi.fn<(...args: unknown[]) => Promise<unknown>>() }
}));

vi.mock('#lib/api/index.js', () => ({ getApi: () => api }));

import { required } from '#lib/test-support.js';
import { FIRST_STEPS } from '#lib/tutorial/chapters.js';
import { tutorial } from '#lib/tutorial/tutorial.svelte.js';
import TutorialGuide from './TutorialGuide.svelte';

const HOME = '/(app)/characters';
const CHARACTER = '/(app)/characters/[characterId]';
const DIARY = '/(app)/diaries/[diaryId]';
const PROFILE = '/(app)/profile';

const stage = document.createElement('div');

function show(...anchors: string[]): void {
	stage.replaceChildren(
		...anchors.map((anchor) => {
			const element = document.createElement('button');
			element.dataset['tour'] = anchor;
			element.textContent = anchor;
			return element;
		})
	);
}

function openAt(step: string, route: string, chapter = FIRST_STEPS.id): void {
	localStorage.setItem('lh.tutorial', JSON.stringify({ user: '', chapter, step }));
	tutorial.apply({});
	render(TutorialGuide, { route });
}

const pause = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 500));

const bubble = (name: string): ReturnType<typeof page.getByRole> =>
	page.getByRole('dialog', { name });

describe('TutorialGuide', () => {
	beforeEach(async () => {
		api.PATCH.mockReset();
		api.PATCH.mockResolvedValue({ data: { payload: {} } });
		localStorage.removeItem('lh.tutorial');
		stage.replaceChildren();
		document.body.append(stage);
		await page.viewport(1280, 800);
	});

	afterEach(() => {
		stage.remove();
		window.scrollTo({ top: 0, behavior: 'instant' });
		stage.removeAttribute('style');
	});

	it('offers the tour and starts it', async () => {
		show('new-character');
		tutorial.apply({});
		render(TutorialGuide, { route: HOME });

		await page.getByRole('button', { name: 'Inizia' }).click();

		await expect.element(bubble('Crea il tuo personaggio')).toBeVisible();
	});

	it('says where to find the tour when it is refused', async () => {
		tutorial.apply({});
		render(TutorialGuide, { route: HOME });

		await page.getByRole('button', { name: 'Non ora' }).click();

		await expect.element(page.getByText(/nella Guida, dal menu dell’account/)).toBeVisible();
		await expect.element(bubble('Facciamo un giro?')).not.toBeInTheDocument();
	});

	it('goes on to the next step when the upload is skipped', async () => {
		show('new-sheet');
		openAt('upload', '/(app)/characters/[characterId]/sheets', 'sheets');

		await page.getByRole('button', { name: 'Salta' }).click();

		await expect.element(bubble('Usa la scheda')).toBeVisible();
	});

	it('tells the steps that cannot be shown after a skip, with the page still locked', async () => {
		show('new-character');
		openAt('create-character', HOME);

		await page.getByRole('button', { name: 'Salta' }).click();

		await expect.element(bubble('Le sezioni del personaggio')).toHaveTextContent(/Solo da leggere/);
		await expect.element(page.getByRole('button', { name: 'Avanti' })).toBeVisible();
		expect(getComputedStyle(required(stage.querySelector('button'))).pointerEvents).toBe('none');
	});

	it('shows the steps whose element is there even after a skip', async () => {
		show('diary-page', 'keyword-tool');
		openAt('write', DIARY, 'diary');
		await page.getByRole('button', { name: 'Salta' }).click();
		await expect.element(bubble('Il segnalibro')).toHaveTextContent(/Solo da leggere/);

		await page.getByRole('button', { name: 'Avanti' }).click();

		await expect.element(bubble('Le parole chiave')).not.toHaveTextContent(/Solo da leggere/);
	});

	it('goes straight on when there is no room for another character', async () => {
		show('characters-full');

		openAt('create-character', HOME, 'story');

		await expect.element(bubble('La sua storia')).toBeVisible();
		await expect.element(page.getByRole('button', { name: 'Indietro' })).not.toBeInTheDocument();
	});

	it('finds an element that serves more than one step', async () => {
		show('character-card player-card');

		openAt('open-character', HOME, 'story');

		await expect.element(bubble('Scegli un personaggio')).toBeVisible();
	});

	it('goes on by itself when the character appears', async () => {
		show('new-character');
		openAt('create-character', HOME);
		await expect.element(bubble('Crea il tuo personaggio')).toBeVisible();

		show('new-character', 'character-card');

		await expect.element(bubble('Entra nei suoi diari')).toBeVisible();
	});

	it('hides while a modal window is open', async () => {
		show('new-diary');
		openAt('create-diary', CHARACTER);
		await expect.element(bubble('Rilega il primo diario')).toBeVisible();
		const dialog = document.createElement('dialog');
		stage.append(dialog);

		dialog.showModal();
		await expect.element(bubble('Rilega il primo diario')).not.toBeInTheDocument();
		dialog.close();

		await expect.element(bubble('Rilega il primo diario')).toBeVisible();
	});

	it('keeps Escape from closing what the step needs', async () => {
		const pressed: string[] = [];
		const note = (event: KeyboardEvent): void => {
			pressed.push(event.key);
		};
		show('open-settings');
		openAt('open-settings', PROFILE, 'account');
		await expect.element(page.getByText('Premi «Impostazioni».')).toBeVisible();
		required(stage.querySelector('button')).focus();
		window.addEventListener('keydown', note);

		await userEvent.keyboard('{Escape}');

		window.removeEventListener('keydown', note);
		expect(pressed).toEqual([]);
	});

	it('lets Escape close a modal window opened by the step', async () => {
		show('new-diary');
		openAt('create-diary', CHARACTER);
		await expect.element(bubble('Rilega il primo diario')).toBeVisible();
		const dialog = document.createElement('dialog');
		stage.append(dialog);
		dialog.showModal();

		await userEvent.keyboard('{Escape}');

		await expect.poll(() => dialog.open).toBe(false);
	});

	it('goes back to open the menu when the entry of the step is not there', async () => {
		show('account-menu');

		openAt('open-settings', PROFILE, 'account');

		await expect.element(page.getByText('Premi qui per aprire il menu.')).toBeVisible();
	});

	it('takes the focus at every step, so that a screen reader reads it', async () => {
		show('diary-page', 'editor-toolbar');
		openAt('write', DIARY);

		await page.getByRole('button', { name: 'Avanti' }).click();

		await expect.element(bubble('Dai forma al testo')).toHaveFocus();
	});

	it('leaves the tour only from its own button', async () => {
		show('editor-toolbar');
		openAt('format', DIARY);
		await expect.element(bubble('Dai forma al testo')).toHaveFocus();

		await userEvent.keyboard('{Escape}');
		await userEvent.click(document.body, { position: { x: 5, y: 700 } });
		const stillOpen = bubble('Dai forma al testo').elements().length;
		await page.getByRole('button', { name: 'Esci dal tutorial' }).click();

		expect(stillOpen).toBe(1);
		await expect.element(bubble('Dai forma al testo')).not.toBeInTheDocument();
	});

	it('lets only the element of the step be pressed', async () => {
		const pressed: string[] = [];
		show('account-menu', 'new-character');
		stage.addEventListener('click', (event) => {
			pressed.push((event.target as HTMLElement).textContent);
		});
		openAt('create-character', HOME);
		await expect.element(bubble('Crea il tuo personaggio')).toBeVisible();
		const [other, wanted] = [...stage.querySelectorAll('button')];

		other?.click();
		wanted?.click();

		expect(pressed).toEqual(['new-character']);
		expect(getComputedStyle(required(other)).pointerEvents).toBe('none');
		expect(getComputedStyle(required(wanted)).pointerEvents).toBe('auto');
	});

	it('keeps the keyboard between the element of the step and the bubble', async () => {
		show('account-menu', 'new-character');
		openAt('create-character', HOME);
		await expect.element(bubble('Crea il tuo personaggio')).toHaveFocus();
		const reached: (string | null)[] = [];
		const note = (): void => {
			reached.push(document.activeElement?.ariaLabel ?? document.activeElement?.textContent ?? '');
		};

		await userEvent.keyboard('{Tab}');
		note();
		await userEvent.keyboard('{Tab}');
		note();
		await userEvent.keyboard('{Tab}');
		note();
		await userEvent.keyboard('{Tab}');
		note();

		expect(reached.map((name) => name?.trim())).toEqual([
			'new-character',
			'Esci dal tutorial',
			'Esci',
			'Salta'
		]);
	});

	it('gives the page back when the tour ends', async () => {
		show('account-menu');
		openAt('finish', DIARY);
		const other = required(stage.querySelector('button'));
		await expect.poll(() => getComputedStyle(other).pointerEvents).toBe('none');

		await page.getByRole('button', { name: 'Fine' }).click();

		await expect.poll(() => getComputedStyle(other).pointerEvents).toBe('auto');
	});

	it.each(['Esci', 'Esci dal tutorial'])('can be left at any step with "%s"', async (name) => {
		show('new-character');
		openAt('create-character', HOME);

		await page.getByRole('button', { name, exact: true }).click();

		await expect.element(bubble('Crea il tuo personaggio')).not.toBeInTheDocument();
	});

	it('disappears and frees the page while the element of the step is missing', async () => {
		show('account-menu', 'editor-toolbar');
		openAt('format', DIARY);
		await expect.element(bubble('Dai forma al testo')).toBeVisible();

		show('account-menu');

		await expect.element(bubble('Dai forma al testo')).not.toBeInTheDocument();
		expect(getComputedStyle(required(stage.querySelector('button'))).pointerEvents).toBe('auto');
	});

	it('stops and says why when the element of the step never comes', async () => {
		openAt('create-diary', CHARACTER);

		await expect.element(page.getByText(/manca quello che serve/), { timeout: 8000 }).toBeVisible();

		expect(tutorial.chapter).toBeNull();
	});

	it('shows the button to press of a tall card on a phone held sideways', async () => {
		await page.viewport(844, 390);
		show('character-card', 'open-character');
		const [card, button] = [...stage.querySelectorAll('button')];
		required(card).style.cssText = 'display:block;height:1200px';
		required(card).append(required(button));

		openAt('open-character', HOME);

		await expect.element(bubble('Entra nei suoi diari')).toBeVisible();
		await expect.element(page.elementLocator(required(button))).toBeInViewport();
	});

	it('brings the element back into view when the phone is turned', async () => {
		await page.viewport(390, 844);
		show('new-character');
		stage.style.padding = '1200px 0';
		const bottom = (): number =>
			required(stage.querySelector('button')).getBoundingClientRect().bottom;
		openAt('create-character', HOME);
		await expect.poll(bottom).toBeLessThanOrEqual(844);
		window.scrollTo({ top: 0, behavior: 'instant' });

		await page.viewport(844, 390);

		await expect.poll(bottom).toBeLessThanOrEqual(390);
	});

	it('keeps in view an element that opens and grows', async () => {
		await page.viewport(390, 844);
		show('diary-keywords');
		stage.style.padding = '600px 0 1200px';
		openAt('keyword-list', DIARY, 'diary');
		await pause();
		const element = required(stage.querySelector('button'));

		element.style.cssText = 'display:block;height:460px';

		await expect.poll(() => element.getBoundingClientRect().bottom).toBeLessThanOrEqual(844);
	});

	it('does not move the page of who is writing', async () => {
		show('diary-page');
		stage.style.padding = '300px 0 2000px';
		stage.style.setProperty('overflow-anchor', 'none');
		const text = document.createElement('div');
		text.contentEditable = 'true';
		text.dataset['tour'] = 'page-text';
		stage.append(text);
		openAt('write', DIARY);
		await expect.element(page.getByRole('dialog')).toBeVisible();
		await pause();
		window.scrollTo({ top: 38, behavior: 'instant' });
		text.focus({ preventScroll: true });

		required(stage.querySelector('button')).style.cssText = 'display:block;height:1200px';
		await pause();

		expect(window.scrollY).toBe(38);
	});

	it.each([
		[320, 568],
		[390, 844],
		[667, 375],
		[1280, 800],
		[3440, 1440]
	])('fits a %i x %i screen with targets big enough for a thumb', async (width, height) => {
		await page.viewport(width, height);
		show('save-status');
		openAt('save', DIARY);
		await expect.element(bubble('Controlla il salvataggio')).toBeVisible();

		const box = bubble('Controlla il salvataggio').element().getBoundingClientRect();
		const targets = [
			...bubble('Controlla il salvataggio').element().querySelectorAll('button')
		].map((button) => Math.min(button.offsetWidth, button.offsetHeight));

		expect(Math.min(box.left, box.top)).toBeGreaterThanOrEqual(0);
		expect(box.right).toBeLessThanOrEqual(width);
		expect(box.bottom).toBeLessThanOrEqual(height);
		expect(Math.min(...targets)).toBeGreaterThanOrEqual(44);
	});
});
