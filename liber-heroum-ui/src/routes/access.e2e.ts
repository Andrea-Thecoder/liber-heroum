import { expect, signIn, test } from './fixtures.js';

const routes = [
	'/accedi',
	'/registrati',
	'/password-dimenticata',
	'/nuova-password#token=abc',
	'/verifica-email#token=abc'
];

const privateRoutes = ['/cambia-password', '/conferma-password'];

const screens = [
	{ width: 280, height: 800 },
	{ width: 320, height: 800 },
	{ width: 390, height: 844 },
	{ width: 667, height: 375 },
	{ width: 768, height: 1024 },
	{ width: 1280, height: 800 },
	{ width: 3440, height: 1440 }
];

for (const { route, prepare } of [
	...routes.map((route) => ({ route, prepare: () => Promise.resolve() })),
	...privateRoutes.map((route) => ({ route, prepare: signIn }))
]) {
	for (const { width, height } of screens) {
		test(`${route} fits ${String(width)} x ${String(height)} with targets of 44 px`, async ({
			page
		}) => {
			await page.setViewportSize({ width, height });
			await prepare(page);
			await page.goto(route);
			await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

			const { overflow, small } = await page.evaluate(() => ({
				overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
				small: Array.from(
					document.querySelectorAll(
						'header a, main > a, form button, form a.inline-flex, label:has(input)'
					)
				).filter((element) => element.getBoundingClientRect().height < 44).length
			}));

			expect(overflow).toBe(0);
			expect(small).toBe(0);
		});
	}
}

for (const route of [...privateRoutes, '/characters']) {
	test(`${route} asks an anonymous visitor to log in and remembers the page`, async ({ page }) => {
		await page.goto(route);

		await expect(page).toHaveURL(`/accedi?ritorno=${encodeURIComponent(route)}`);
		await expect(page.getByRole('heading', { level: 1 })).toHaveText('La tua avventura ti attende');
	});
}

for (const route of ['/accedi', '/registrati']) {
	test(`${route} has a link that goes back to the home`, async ({ page }) => {
		await page.goto(route);

		await page.getByRole('link', { name: 'Torna alla home' }).click();

		await expect(page).toHaveURL('/');
		await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
	});
}
