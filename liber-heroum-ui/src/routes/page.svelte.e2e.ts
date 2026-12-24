import { expect, test } from './fixtures.js';

test('landing page shows the hero and the login button', async ({ page }) => {
	await page.goto('/');
	await expect(
		page.getByRole('heading', { level: 1, name: 'Ogni eroe merita il suo diario.' })
	).toBeVisible();
	await expect(page.getByRole('button', { name: 'Crea il tuo diario' })).toBeVisible();
});

test.describe('theme', () => {
	test.describe('light system preference', () => {
		test.use({ colorScheme: 'light' });

		test('uses the parchment theme', async ({ page }) => {
			await page.goto('/');
			await expect(page.locator('html')).toHaveAttribute('data-theme', 'pergamena');
		});
	});

	test.describe('dark system preference', () => {
		test.use({ colorScheme: 'dark' });

		test('uses the purple theme', async ({ page }) => {
			await page.goto('/');
			await expect(page.locator('html')).toHaveAttribute('data-theme', 'viola');
		});
	});
});

test.describe('theme switch', () => {
	test.use({ colorScheme: 'light' });

	test('keeps the chosen theme after a reload', async ({ page }) => {
		await page.goto('/');
		await page.getByRole('button', { name: 'Tema: sistema. Passa a chiaro' }).click();
		await page.getByRole('button', { name: 'Tema: chiaro. Passa a scuro' }).click();

		await page.reload();

		await expect(page.locator('html')).toHaveAttribute('data-theme', 'viola');
		await expect(page.getByRole('button', { name: 'Tema: scuro. Passa a sistema' })).toBeVisible();
	});

	test('follows the system when the system preference changes', async ({ page }) => {
		await page.goto('/');
		await expect(page.locator('html')).toHaveAttribute('data-theme', 'pergamena');

		await page.emulateMedia({ colorScheme: 'dark' });
		await expect(page.locator('html')).toHaveAttribute('data-theme', 'viola');
	});

	test('ignores the system once a theme is chosen', async ({ page }) => {
		await page.goto('/');
		await page.getByRole('button', { name: 'Tema: sistema. Passa a chiaro' }).click();

		await page.emulateMedia({ colorScheme: 'dark' });
		await expect(page.locator('html')).toHaveAttribute('data-theme', 'pergamena');
	});
});

test.describe('mobile', () => {
	test.use({ viewport: { width: 390, height: 844 } });

	test('does not scroll horizontally', async ({ page }) => {
		await page.goto('/');
		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth - document.documentElement.clientWidth
		);
		expect(overflow).toBe(0);
	});
});

test('on load an anonymous visitor stays on the home with the login ready', async ({ page }) => {
	await page.goto('/');

	await expect(
		page.getByRole('navigation', { name: 'Principale' }).getByRole('button', { name: 'Accedi' })
	).toBeEnabled();
	expect(new URL(page.url()).pathname).toBe('/');
});

test('the silent check page hands the answer back to the app', async ({ page }) => {
	const response = await page.request.get('/silent-check-sso.html');

	expect(response.status()).toBe(200);
	expect(await response.text()).toContain('parent.postMessage(location.href, location.origin)');
});

for (const { button, address, title } of [
	{
		button: 'Accedi',
		address: '/accedi?ritorno=%2Fcharacters',
		title: 'Bentornato, avventuriero'
	},
	{ button: 'Registrati', address: '/registrati', title: 'Crea il tuo account' }
]) {
	test(`the button ${button} opens our page`, async ({ page }) => {
		await page.goto('/');

		await page
			.getByRole('navigation', { name: 'Principale' })
			.getByRole('button', { name: button })
			.click();

		await expect(page).toHaveURL(address);
		await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
	});
}
