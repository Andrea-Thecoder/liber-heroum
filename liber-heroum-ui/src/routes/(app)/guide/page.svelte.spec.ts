import { page } from 'vitest/browser';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import '../../layout.css';

const { goto } = vi.hoisted(() => ({ goto: vi.fn<(url: string) => Promise<void>>() }));

vi.mock('$app/navigation', () => ({ goto }));
vi.mock('$app/state', () => ({ page: { url: { pathname: '/guide' } } }));
vi.mock('#lib/api/index.js', () => ({ getApi: vi.fn() }));

import { tutorial } from '#lib/tutorial/tutorial.svelte.js';
import { accessibilityProblems } from '#lib/axe-test-support.js';
import Page from './+page.svelte';

const restart = (title: string): ReturnType<typeof page.getByRole> =>
	page.getByRole('button', { name: `Completato, riavvia: ${title}` });

describe('guide page', () => {
	beforeEach(async () => {
		localStorage.removeItem('lh.tutorial');
		tutorial.apply({});
		goto.mockReset();
		goto.mockResolvedValue(undefined);
		await page.viewport(1280, 800);
	});

	it.each(['pergamena', 'viola'])(
		'has no WCAG A or AA problem that axe can find in the %s theme',
		async (theme) => {
			render(Page);
			await expect.element(page.getByRole('heading', { level: 1 })).toBeVisible();

			const problems = await accessibilityProblems(theme);

			expect(problems).toEqual([]);
		}
	);

	it('lists every chapter, each with its own button', async () => {
		render(Page);

		await expect.element(page.getByRole('heading', { level: 1 })).toHaveTextContent('Guida');
		expect(
			page
				.getByRole('button', { name: /^Avvia/ })
				.elements()
				.map((button) => button.ariaLabel)
		).toEqual([
			'Avvia: Primi passi',
			'Avvia: Il diario',
			'Avvia: La storia',
			'Avvia: Le schede',
			'Avvia: Account'
		]);
	});

	it.each([
		['Le schede', '/characters', 'sheets'],
		['Account', '/profile', 'account']
	])('starts "%s" on %s', async (title, address, chapter) => {
		render(Page);

		await page.getByRole('button', { name: `Avvia: ${title}` }).click();

		expect(goto).toHaveBeenCalledWith(address);
		expect(tutorial.chapter?.id).toBe(chapter);
	});

	it('marks only the chapters already completed', async () => {
		tutorial.apply({ tutorial: { offered: true, done: ['story'] } });

		render(Page);

		await expect.element(restart('La storia').getByText('Completato')).toBeVisible();
		expect(
			page
				.getByRole('button', { name: /^Completato/ })
				.elements()
				.map((button) => button.ariaLabel)
		).toEqual(['Completato, riavvia: La storia']);
	});

	it('offers to restart a completed chapter under the pointer', async () => {
		tutorial.apply({ tutorial: { offered: true, done: ['story'] } });
		render(Page);

		await restart('La storia').hover();

		await expect.element(page.getByText('Riavvia', { exact: true })).toBeVisible();
		await expect.element(restart('La storia').getByText('Completato')).not.toBeVisible();
	});

	it('restarts a completed chapter from the beginning', async () => {
		tutorial.apply({ tutorial: { offered: true, done: ['account'] } });
		render(Page);

		await restart('Account').click();

		expect(goto).toHaveBeenCalledWith('/profile');
		expect(tutorial.chapter?.id).toBe('account');
	});

	it.each([320, 390, 768, 1280, 3440])('fits a %i px wide screen', async (width) => {
		await page.viewport(width, 800);
		tutorial.apply({ tutorial: { offered: true, done: ['account'] } });

		render(Page);

		await expect.element(restart('Account')).toBeVisible();
		expect(document.documentElement.scrollWidth - document.documentElement.clientWidth).toBe(0);
	});
});
