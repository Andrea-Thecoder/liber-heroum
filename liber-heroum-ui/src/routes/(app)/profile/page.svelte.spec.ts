import { page, userEvent } from 'vitest/browser';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import '../../layout.css';

const { logout, close, recent, reauthenticate, navigate } = vi.hoisted(() => ({
	logout: vi.fn(() => Promise.resolve()),
	close: vi.fn(() => Promise.resolve()),
	recent: vi.fn<() => boolean>(),
	reauthenticate: vi.fn<(returnTo: string) => Promise<void>>(),
	navigate: vi.fn<(...args: unknown[]) => void>()
}));

vi.mock('$app/navigation', () => ({ goto: navigate }));
vi.mock('#lib/profile/account.js', () => ({ closeAccount: close }));

vi.mock('$app/state', () => ({ page: { url: { pathname: '/profile' } } }));
const { change, removeAccount, confirmPassword } = vi.hoisted(() => ({
	confirmPassword: vi.fn<(password: string) => Promise<void>>(),
	change: vi.fn<(...args: unknown[]) => Promise<string | null>>(),
	removeAccount: vi.fn<(...args: unknown[]) => Promise<void>>()
}));

vi.mock('#lib/access/gateway.js', () => ({ access: { confirmPassword } }));
vi.mock('#lib/api/index.js', () => ({
	getApi: () => ({
		GET: (path: string) =>
			path === '/me/payments'
				? Promise.resolve({ data: { list: [], totalRows: 0, totalPages: 0, page: 1 } })
				: Promise.reject(new Error(`${path} non serve in questi test`))
	})
}));
vi.mock('#lib/profile/api.js', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	changeAvatar: change,
	deleteAccount: removeAccount
}));
vi.mock('#lib/auth/auth.svelte.js', () => ({
	auth: {
		logout,
		recentlyAuthenticated: recent,
		reauthenticate,
		get user() {
			return {
				nickname: 'lyra',
				name: null,
				email: 'lyra@esempio.it'
			};
		}
	}
}));

import { AccessError } from '#lib/access/problems.js';
import { RecentLoginRequiredError } from '#lib/profile/api.js';
import { profileAvatar } from '#lib/profile/avatar.svelte.js';
import { lastPlace } from '#lib/ui/last-place.svelte.js';
import { required } from '#lib/test-support.js';
import { chooseAndCrop, samplePng } from '#lib/ui/test-image.js';
import Page from './+page.svelte';

const id = '3f2b8c1e-5a47-4d0e-9b6a-1c2d3e4f5a6b';

function renderPage(premium = false): void {
	render(Page, {
		data: {
			profile: {
				email: 'lyra@esempio.it',
				premium,
				storageUsedBytes: 13002342,
				storageLimitBytes: 104857600
			},
			id
		},
		params: {}
	} as never);
}

describe('profile page', () => {
	beforeEach(async () => {
		logout.mockClear();
		close.mockClear();
		recent.mockReset();
		recent.mockReturnValue(true);
		reauthenticate.mockReset();
		reauthenticate.mockResolvedValue();
		sessionStorage.clear();
		navigate.mockReset();
		window.history.replaceState(null, '', '/');
		lastPlace.record(new URL('/', window.location.origin));
		confirmPassword.mockReset();
		confirmPassword.mockResolvedValue();
		removeAccount.mockReset();
		removeAccount.mockResolvedValue();
		change.mockReset();
		change.mockResolvedValue('http://img.test/new.png');
		profileAvatar.url = null;
		await page.viewport(1280, 800);
	});

	it('shows the title and a way back to the characters', async () => {
		renderPage();

		await expect
			.element(page.getByRole('heading', { level: 1 }))
			.toHaveTextContent('Il tuo profilo');
		await expect
			.element(page.getByRole('link', { name: 'Tutti i personaggi' }))
			.toHaveAttribute('href', '/');
		expect(page.getByRole('navigation', { name: 'Area personale' }).elements()).toHaveLength(0);
	});

	it('leads back to the page the user was on before opening the profile', async () => {
		lastPlace.record(new URL('/diaries/d1?vista=2', window.location.origin));
		lastPlace.record(new URL('/settings', window.location.origin));
		renderPage();

		await expect
			.element(page.getByRole('link', { name: 'Torna al diario' }))
			.toHaveAttribute('href', '/diaries/d1?vista=2');
	});

	it('greets the account by nickname, not by email', async () => {
		renderPage();

		await expect.element(page.getByText('lyra', { exact: true })).toBeVisible();
	});

	it('shows email, plan and identifier as read-only values', async () => {
		renderPage();

		await expect.element(page.getByLabelText('Email')).toHaveTextContent('lyra@esempio.it');
		await expect.element(page.getByLabelText('Piano')).toHaveTextContent('Gratuito');
		await expect.element(page.getByLabelText('Identificativo')).toHaveTextContent(id);
	});

	it('shows how much storage the files of the account take', async () => {
		renderPage();

		await expect
			.element(page.getByRole('progressbar', { name: '12,4 MB di 100 MB' }))
			.toHaveAttribute('aria-valuenow', '13002342');
	});

	it('shows the premium plan', async () => {
		renderPage(true);

		await expect.element(page.getByLabelText('Piano')).toHaveTextContent('Premium');
		await expect.element(page.getByText('Piano premium')).toBeVisible();
	});

	it('logs out from the summary card', async () => {
		renderPage();

		await page.getByRole('button', { name: 'Esci', exact: true }).click();

		expect(logout).toHaveBeenCalledOnce();
	});

	it('does not scroll horizontally on a phone', async () => {
		await page.viewport(390, 844);
		renderPage();
		await expect.element(page.getByRole('heading', { level: 1 })).toBeVisible();

		expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(390);
	});
	it('does not show the email next to the photo', async () => {
		renderPage();

		await expect.element(page.getByLabelText('Email')).toHaveTextContent('lyra@esempio.it');
		const summary = page.getByRole('region', { name: 'Riepilogo dell’account' }).element();
		expect(summary.textContent).not.toContain('lyra@esempio.it');
	});

	it('has a quill on the photo that opens the image dialog', async () => {
		renderPage();

		await page.getByRole('button', { name: 'Cambia l’immagine del profilo' }).click();

		await expect.element(page.getByRole('dialog')).toBeVisible();
		await expect.element(page.getByRole('heading', { name: 'Immagine del profilo' })).toBeVisible();
		await expect.element(page.getByRole('button', { name: 'Salva l’immagine' })).toBeDisabled();
	});

	it('uploads the chosen image, shows it and says so', async () => {
		renderPage();
		await page.getByRole('button', { name: 'Cambia l’immagine del profilo' }).click();
		await chooseAndCrop(await samplePng('io.png'));

		await page.getByRole('button', { name: 'Salva l’immagine' }).click();

		await expect.poll(() => change.mock.calls.length).toBe(1);
		const sent = change.mock.calls[0]?.[1] as { type: string; file: File };
		expect(sent.type).toBe('replace');
		expect(sent.file.name).toBe('io.webp');
		expect(profileAvatar.url).toBe('http://img.test/new.png');
		await expect.element(page.getByText('Immagine del profilo salvata.')).toBeVisible();
	});

	it('removes the current image', async () => {
		profileAvatar.url = 'http://img.test/old.png';
		change.mockResolvedValue(null);
		renderPage();
		await page.getByRole('button', { name: 'Cambia l’immagine del profilo' }).click();

		await page.getByRole('button', { name: 'Rimuovi' }).click();
		await page.getByRole('button', { name: 'Salva l’immagine' }).click();

		await expect.poll(() => change.mock.calls.length).toBe(1);
		expect(change.mock.calls[0]?.[1]).toEqual({ type: 'remove' });
		expect(profileAvatar.url).toBeNull();
	});

	describe('while the image is being uploaded', () => {
		let finish: (value: string | null) => void = () => undefined;

		async function savePending(): Promise<void> {
			change.mockImplementation(
				() =>
					new Promise<string | null>((resolve) => {
						finish = resolve;
					})
			);
			renderPage();
			await page.getByRole('button', { name: 'Cambia l’immagine del profilo' }).click();
			await chooseAndCrop(await samplePng('io.png'));
			await page.getByRole('button', { name: 'Salva l’immagine' }).click();
			await vi.waitFor(() => {
				expect(change).toHaveBeenCalledTimes(1);
			});
		}

		it('stays open when Escape is pressed', async () => {
			await savePending();

			await userEvent.keyboard('{Escape}');

			await expect.element(page.getByRole('dialog')).toBeVisible();
		});

		it('stays open when the backdrop is pressed and released', async () => {
			await savePending();
			const dialog = page.getByRole('dialog').element();

			dialog.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
			dialog.dispatchEvent(new MouseEvent('click', { bubbles: true }));

			await expect.element(page.getByRole('dialog')).toBeVisible();
		});

		it('closes as usual after the upload has finished', async () => {
			await savePending();
			await userEvent.keyboard('{Escape}');

			finish('http://img.test/new.png');

			await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
		});
	});

	it('keeps the dialog open and shows the server message when the upload fails', async () => {
		change.mockRejectedValue(new Error('File troppo grande'));
		renderPage();
		await page.getByRole('button', { name: 'Cambia l’immagine del profilo' }).click();
		await chooseAndCrop(await samplePng('io.png'));

		await page.getByRole('button', { name: 'Salva l’immagine' }).click();

		await expect.element(page.getByRole('alert')).toHaveTextContent('File troppo grande');
		await expect.element(page.getByRole('dialog')).toBeVisible();
	});
	it('opens the page to change the password', async () => {
		renderPage();

		await page.getByRole('button', { name: 'Cambia password' }).click();

		await expect.poll(() => navigate.mock.calls).toEqual([['/cambia-password']]);
	});

	it('asks for confirmation before deleting the account and says it cannot be undone', async () => {
		renderPage();

		await page.getByRole('button', { name: 'Elimina account' }).click();

		await expect.element(page.getByRole('dialog')).toBeVisible();
		await expect.element(page.getByRole('heading', { name: 'Eliminare l’account?' })).toBeVisible();
		await expect
			.element(page.getByText('Non si può annullare e non c’è modo di recuperare i dati.'))
			.toBeVisible();
		await expect.element(page.getByText('tutti i tuoi personaggi;')).toBeVisible();
		expect(removeAccount).not.toHaveBeenCalled();
	});

	it('asks for the password only inside the dialog, even when the login is not recent', async () => {
		recent.mockReturnValue(false);
		renderPage();

		await page.getByRole('button', { name: 'Elimina account' }).click();

		await expect.element(page.getByLabelText('Password', { exact: true })).toBeVisible();
		expect(reauthenticate).not.toHaveBeenCalled();
	});

	it('enables the deletion only after a password is typed', async () => {
		renderPage();
		await page.getByRole('button', { name: 'Elimina account' }).click();
		const confirm = page.getByRole('button', { name: 'Elimina per sempre' });
		await expect.element(confirm).toBeDisabled();

		await page.getByLabelText('Password', { exact: true }).fill('g');

		await expect.element(confirm).toBeEnabled();
	});

	it('deletes nothing with a wrong password', async () => {
		confirmPassword.mockRejectedValue(new AccessError('password-wrong'));
		renderPage();
		await page.getByRole('button', { name: 'Elimina account' }).click();
		await page.getByLabelText('Password', { exact: true }).fill('sbagliata');

		await page.getByRole('button', { name: 'Elimina per sempre' }).click();

		await expect.element(page.getByRole('alert')).toHaveTextContent('Password non valida.');
		await expect
			.element(page.getByLabelText('Password', { exact: true }))
			.toHaveAttribute('aria-invalid', 'true');
		expect(removeAccount).not.toHaveBeenCalled();
	});

	it('forgets the typed password when the dialog is closed', async () => {
		renderPage();
		await page.getByRole('button', { name: 'Elimina account' }).click();
		await page.getByLabelText('Password', { exact: true }).fill('granpasso');
		await page.getByRole('button', { name: 'Annulla' }).click();

		await page.getByRole('button', { name: 'Elimina account' }).click();

		await expect.element(page.getByLabelText('Password', { exact: true })).toHaveValue('');
	});

	it('does not open the dialog again on a reload', async () => {
		window.history.replaceState(null, '', '/profile?elimina=1');
		renderPage();

		await expect.element(page.getByRole('heading', { level: 1 })).toBeVisible();
		expect(page.getByRole('dialog').elements()).toHaveLength(0);
	});

	it('says in advance that deleting the account cannot be undone', async () => {
		renderPage();

		await expect
			.element(
				page.getByRole('region', { name: 'Elimina l’account' }).getByText(/Non si può\s+annullare/)
			)
			.toBeVisible();
	});

	it('offers a copy of the data inside the account', async () => {
		renderPage();

		await expect
			.element(
				page
					.getByRole('region', { name: 'Il tuo account' })
					.getByRole('button', { name: 'Scarica i miei dati' })
			)
			.toBeVisible();
	});

	it('does nothing when the deletion is cancelled', async () => {
		renderPage();
		await page.getByRole('button', { name: 'Elimina account' }).click();

		await page.getByRole('button', { name: 'Annulla' }).click();

		expect(removeAccount).not.toHaveBeenCalled();
		expect(close).not.toHaveBeenCalled();
		await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
	});

	it('deletes the account and then closes the session once confirmed', async () => {
		renderPage();
		await page.getByRole('button', { name: 'Elimina account' }).click();
		await page.getByLabelText('Password', { exact: true }).fill('granpasso');

		await page.getByRole('button', { name: 'Elimina per sempre' }).click();

		await expect.poll(() => removeAccount.mock.calls.length).toBe(1);
		await expect.poll(() => close.mock.calls.length).toBe(1);
		expect(confirmPassword).toHaveBeenCalledWith('granpasso');
		expect(logout).not.toHaveBeenCalled();
	});

	it('does not loop when the server refuses even after a recent login', async () => {
		removeAccount.mockRejectedValue(new RecentLoginRequiredError());
		renderPage();
		await page.getByRole('button', { name: 'Elimina account' }).click();
		await page.getByLabelText('Password', { exact: true }).fill('granpasso');

		await page.getByRole('button', { name: 'Elimina per sempre' }).click();

		await expect
			.element(page.getByRole('alert'))
			.toHaveTextContent('Non riesco a confermare il tuo accesso');
		expect(reauthenticate).not.toHaveBeenCalled();
		expect(close).not.toHaveBeenCalled();
	});

	it('keeps the account and shows the problem when the deletion fails', async () => {
		removeAccount.mockRejectedValue(
			new Error('Non riesco a eliminare l’account. Riprova più tardi.')
		);
		renderPage();
		await page.getByRole('button', { name: 'Elimina account' }).click();
		await page.getByLabelText('Password', { exact: true }).fill('granpasso');

		await page.getByRole('button', { name: 'Elimina per sempre' }).click();

		await expect
			.element(page.getByRole('alert'))
			.toHaveTextContent('Non riesco a eliminare l’account. Riprova più tardi.');
		expect(close).not.toHaveBeenCalled();
		await expect.element(page.getByRole('button', { name: 'Elimina per sempre' })).toBeEnabled();
	});
});

describe('profile page on tablets', () => {
	function rect(element: Element): DOMRect {
		return element.getBoundingClientRect();
	}

	function summarySection(): Element {
		return required(document.querySelector('section[aria-label="Riepilogo dell’account"]'));
	}

	function accountSection(): Element {
		return required(
			[...document.querySelectorAll('section')].find(
				(section) => section !== summarySection() && section.textContent.includes('Il tuo account')
			)
		);
	}

	function logoutIn(summary: Element): Element {
		return required(
			[...summary.querySelectorAll('button')].find((button) => button.textContent.trim() === 'Esci')
		);
	}

	it('puts the summary above the cards at full width below 900 px', async () => {
		await page.viewport(768, 1024);
		renderPage();

		const summary = summarySection();
		const account = accountSection();

		expect(rect(summary).bottom).toBeLessThanOrEqual(rect(account).top);
		expect(Math.abs(rect(summary).width - rect(account).width)).toBeLessThan(2);
	});

	it('lays the summary out as a row between 641 and 899 px', async () => {
		await page.viewport(768, 1024);
		renderPage();

		const summary = summarySection();
		const avatar = required(summary.querySelector('[class*="size-[104px]"]'));
		const logoutButton = logoutIn(summary);

		expect(rect(avatar).left).toBeLessThan(rect(logoutButton).left);
		expect(
			Math.abs(
				rect(avatar).top +
					rect(avatar).height / 2 -
					(rect(logoutButton).top + rect(logoutButton).height / 2)
			)
		).toBeLessThan(60);
		expect(rect(logoutButton).width).toBeLessThan(rect(summary).width / 2);
	});

	it('keeps the summary as a centred column on a phone', async () => {
		await page.viewport(390, 844);
		renderPage();

		const summary = summarySection();
		const logoutButton = logoutIn(summary);

		expect(rect(logoutButton).width).toBeGreaterThan(rect(summary).width * 0.7);
	});

	it('shows the summary next to the cards from 900 px', async () => {
		await page.viewport(1024, 800);
		renderPage();

		const summary = summarySection();
		const account = accountSection();

		expect(rect(summary).right).toBeLessThanOrEqual(rect(account).left);
		expect(rect(summary).width).toBeLessThanOrEqual(341);
	});
});
