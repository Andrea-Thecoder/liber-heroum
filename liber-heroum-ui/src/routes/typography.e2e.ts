import { expect, test } from './fixtures.js';

for (const width of [390, 768, 1360]) {
	test(`selected headings do not overlap from one line to the next at ${String(width)} px`, async ({
		page
	}) => {
		await page.setViewportSize({ width, height: 900 });
		await page.goto('/');
		await page.getByRole('heading', { level: 1 }).waitFor();
		await page.evaluate(() => document.fonts.ready);

		const overlaps = await page.evaluate(() =>
			Array.from(document.querySelectorAll('h1, h2, h3'))
				.map((heading) => {
					const range = document.createRange();
					range.selectNodeContents(heading);
					const heights = Array.from(range.getClientRects()).map((rect) => rect.height);
					return {
						text: heading.textContent,
						tallest: Math.max(...heights),
						lineHeight: parseFloat(getComputedStyle(heading).lineHeight)
					};
				})
				.filter(({ tallest, lineHeight }) => tallest > lineHeight + 1)
		);

		expect(overlaps).toEqual([]);
	});
}
