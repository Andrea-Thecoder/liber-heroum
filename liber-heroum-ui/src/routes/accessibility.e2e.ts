import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './fixtures.js';

const routes = [
	'/',
	'/piani',
	'/faq',
	'/contatti',
	'/feedback',
	'/privacy',
	'/accedi',
	'/registrati',
	'/password-dimenticata',
	'/pagina-che-non-esiste'
];
const standards = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

for (const colorScheme of ['light', 'dark'] as const) {
	test.describe(`${colorScheme} theme`, () => {
		test.use({ colorScheme, contextOptions: { reducedMotion: 'reduce' } });

		for (const route of routes) {
			test(`${route} has no WCAG A or AA problem that axe can find`, async ({ page }) => {
				await page.goto(route);
				await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

				const { violations } = await new AxeBuilder({ page }).withTags(standards).analyze();

				expect(
					violations.map(({ id, nodes }) => ({ id, where: nodes.map(({ target }) => target) }))
				).toEqual([]);
			});
		}
	});
}

for (const route of ['/', '/faq', '/accedi', '/pagina-che-non-esiste']) {
	test(`${route} lets the keyboard skip the header`, async ({ page }) => {
		await page.goto(route);
		await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
		const skip = page.getByRole('link', { name: 'Salta al contenuto' });

		await expect(skip).not.toBeInViewport();
		await skip.focus();
		await expect(skip).toBeInViewport();
		await page.keyboard.press('Enter');

		await expect(page.locator('#contenuto')).toBeFocused();
		await expect(skip).not.toBeInViewport();
	});
}
