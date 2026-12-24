import { test as base, type Page } from '@playwright/test';

export { expect } from '@playwright/test';

const LOGIN_SERVICE = '**/auth/v1/**';

export async function signIn(page: Page): Promise<void> {
	await page.addInitScript(() => {
		const user = {
			id: 'u1',
			aud: 'authenticated',
			email: 'aragorn@esempio.it',
			app_metadata: {},
			user_metadata: {},
			created_at: '2026-12-23T00:00:00Z'
		};
		sessionStorage.setItem(
			'liber-heroum:session',
			JSON.stringify({
				access_token: 'h.e30.s',
				refresh_token: 'r',
				token_type: 'bearer',
				expires_in: 3600,
				expires_at: Math.floor(Date.now() / 1000) + 3600,
				user
			})
		);
	});
}

export const test = base.extend<{ loginService: undefined }>({
	loginService: [
		async ({ context }, use) => {
			await context.route(LOGIN_SERVICE, (route) => route.abort());
			await use(undefined);
		},
		{ auto: true }
	]
});
