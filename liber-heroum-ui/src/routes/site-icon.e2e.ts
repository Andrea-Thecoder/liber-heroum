import { expect, test } from '@playwright/test';

const icons = [
	{ path: '/favicon.svg', type: 'image/svg+xml' },
	{ path: '/favicon.ico', type: 'image/' },
	{ path: '/apple-touch-icon.png', type: 'image/png' }
];

for (const { path, type } of icons) {
	test(`the page links ${path} and the site serves it as an image`, async ({ page, request }) => {
		await page.goto('/');

		const response = await request.get(path);

		await expect(page.locator(`link[href$="${path}"]`)).toHaveCount(1);
		expect(response.headers()['content-type']).toContain(type);
	});
}

test('the manifest lists large icons that the site serves as images', async ({ page, request }) => {
	await page.goto('/');

	const response = await request.get('/site.webmanifest');
	const manifest = (await response.json()) as { icons: { src: string }[] };
	const types = await Promise.all(
		manifest.icons.map(async ({ src }) => (await request.get(src)).headers()['content-type'])
	);

	await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', /site\.webmanifest$/);
	expect(types).toEqual(['image/png', 'image/png']);
});
