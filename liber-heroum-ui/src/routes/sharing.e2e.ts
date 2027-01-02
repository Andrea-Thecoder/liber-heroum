import { expect, test } from '@playwright/test';

test('the page tells its title to who shares the link without running JavaScript', async ({
	request
}) => {
	const response = await request.get('/', { headers: { accept: 'text/html' } });

	expect(await response.text()).toContain(
		'<meta property="og:title" content="Liber Heroum - Le cronache dei tuoi eroi" />'
	);
});
