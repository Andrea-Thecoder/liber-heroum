import { expect, test } from './fixtures.js';

const pages = ['/', '/accedi', '/registrati', '/feedback', '/privacy'];

for (const address of pages) {
	test(`${address} respects the content security policy`, async ({ page }) => {
		const violations: string[] = [];
		await page.exposeFunction('reportViolation', (violation: string) => {
			violations.push(violation);
		});
		await page.addInitScript(() => {
			document.addEventListener('securitypolicyviolation', (event) => {
				const { reportViolation } = window as unknown as {
					reportViolation: (violation: string) => void;
				};
				reportViolation(`${event.violatedDirective} ${event.blockedURI}`);
			});
		});

		const response = await page.goto(address);
		await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

		expect(response?.headers()).toHaveProperty('content-security-policy-report-only');
		expect(violations).toEqual([]);
	});
}
