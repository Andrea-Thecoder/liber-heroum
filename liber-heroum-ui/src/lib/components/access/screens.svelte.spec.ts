import { page, type Locator } from 'vitest/browser';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import '../../../routes/layout.css';
import type { AccessGateway } from '#lib/access/gateway.js';
import { AccessError, EXPIRED_LINK, NO_ANSWER, WRONG_CREDENTIALS } from '#lib/access/problems.js';

const { goto, openFresh } = vi.hoisted(() => ({
	goto: vi.fn(() => Promise.resolve()),
	openFresh: vi.fn<(path: string) => void>()
}));

vi.mock('$app/navigation', () => ({ goto }));
vi.mock('#lib/auth/navigation.js', () => ({ openFresh }));
vi.mock('#lib/access/gateway.js', () => ({ access: {} }));

import AccessMessage from './AccessMessage.svelte';
import ChangeEmailScreen from './ChangeEmailScreen.svelte';
import ChangePasswordScreen from './ChangePasswordScreen.svelte';
import CheckEmailScreen from './CheckEmailScreen.svelte';
import ConfirmPasswordScreen from './ConfirmPasswordScreen.svelte';
import EmailLinkScreen from './EmailLinkScreen.svelte';
import ForgotPasswordScreen from './ForgotPasswordScreen.svelte';
import LoginScreen from './LoginScreen.svelte';
import RegisterScreen from './RegisterScreen.svelte';
import ResetPasswordScreen from './ResetPasswordScreen.svelte';

function gatewayWith(methods: Partial<AccessGateway>): AccessGateway {
	const unexpected = (): Promise<never> => Promise.reject(new Error('unexpected call'));
	return {
		login: unexpected,
		register: unexpected,
		resendVerification: unexpected,
		verifyEmail: unexpected,
		requestPasswordReset: unexpected,
		resetPassword: unexpected,
		changePassword: unexpected,
		confirmPassword: unexpected,
		changeEmail: unexpected,
		resendEmailChange: unexpected,
		confirmEmailChange: unexpected,
		...methods
	};
}

const field = (name: string): Locator => page.getByLabelText(name, { exact: true });
const button = (name: string): Locator => page.getByRole('button', { name, exact: true });
const title = (): Locator => page.getByRole('heading', { level: 1 });

beforeEach(() => {
	goto.mockClear();
	openFresh.mockClear();
});

describe('LoginScreen', () => {
	it('submit_validCredentials_sendsThemAndOpensThePageAskedFor', async () => {
		const login = vi.fn<AccessGateway['login']>(() => Promise.resolve('signed-in'));
		render(LoginScreen, { destination: '/diaries/d1', gateway: gatewayWith({ login }) });

		await field('Email').fill(' aragorn ');
		await field('Password').fill('granpasso');
		await page.getByRole('checkbox', { name: 'Ricordami' }).click();
		await button('Accedi').click();

		await expect.poll(() => openFresh.mock.calls).toEqual([['/diaries/d1']]);
		expect(login).toHaveBeenCalledWith({
			identifier: 'aragorn',
			password: 'granpasso',
			remember: true
		});
	});

	it('submit_wrongCredentials_marksBothFieldsAndClearsOnlyThePassword', async () => {
		const login = (): Promise<never> => Promise.reject(new AccessError('credentials'));
		render(LoginScreen, { destination: '/diaries/d1', gateway: gatewayWith({ login }) });

		await field('Email').fill('aragorn');
		await field('Password').fill('sbagliata');
		await button('Accedi').click();

		await expect.element(page.getByText(WRONG_CREDENTIALS)).toBeVisible();
		await expect.element(field('Email')).toHaveAttribute('aria-invalid', 'true');
		await expect.element(field('Email')).toHaveValue('aragorn');
		await expect.element(field('Email')).toHaveFocus();
		await expect.element(field('Password')).toHaveAttribute('aria-invalid', 'true');
		await expect.element(field('Password')).toHaveValue('');
	});

	it('submit_emailNotVerified_asksToVerifyIt', async () => {
		const login = (): Promise<'email-not-verified'> => Promise.resolve('email-not-verified');
		render(LoginScreen, { destination: '/diaries/d1', gateway: gatewayWith({ login }) });

		await field('Email').fill('aragorn');
		await field('Password').fill('granpasso');
		await button('Accedi').click();

		await expect.element(title()).toHaveTextContent('Verifica l’email');
		await expect.element(page.getByText(/premi «Rinvia email»/)).toBeVisible();
	});

	it('submit_serviceDown_saysSomethingDoesNotAnswer', async () => {
		render(LoginScreen, { destination: '/diaries/d1', gateway: gatewayWith({}) });

		await field('Email').fill('aragorn');
		await field('Password').fill('granpasso');
		await button('Accedi').click();

		await expect.element(page.getByRole('alert')).toHaveTextContent(NO_ANSWER);
	});

	it('render_withNotice_showsItAsStatus', async () => {
		render(LoginScreen, {
			destination: '/diaries/d1',
			notice: 'La tua password è stata aggiornata.'
		});

		await expect
			.element(page.getByRole('status'))
			.toHaveTextContent('La tua password è stata aggiornata.');
	});

	it('toggle_passwordHidden_revealsItAndHidesItAgain', async () => {
		render(LoginScreen, { destination: '/characters' });

		await button('Mostra la password').click();
		await expect.element(field('Password')).toHaveAttribute('type', 'text');

		await button('Nascondi la password').click();
		await expect.element(field('Password')).toHaveAttribute('type', 'password');
	});
});

describe('RegisterScreen', () => {
	async function fillAll(): Promise<void> {
		await page.getByLabelText(/^Nome utente/).fill('aragorn');
		await page.getByLabelText(/^Email/).fill('aragorn@esempio.it');
		await page.getByLabelText(/^Nome(?! utente)/).fill('Aragorn');
		await page.getByLabelText(/^Cognome/).fill('Elessar');
		await page.getByLabelText(/^Password/).fill('granpasso');
		await page.getByLabelText(/^Conferma password/).fill('granpasso');
	}

	it('submit_validData_registersAndAsksToVerifyTheEmail', async () => {
		const register = vi.fn<AccessGateway['register']>(() => Promise.resolve());
		render(RegisterScreen, { gateway: gatewayWith({ register }) });

		await fillAll();
		await button('Registrati').click();

		await expect.element(page.getByText(/aragorn@esempio\.it/)).toBeVisible();
		expect(register).toHaveBeenCalledWith({
			username: 'aragorn',
			email: 'aragorn@esempio.it',
			firstName: 'Aragorn',
			lastName: 'Elessar',
			password: 'granpasso'
		});
	});

	it('submit_emailTaken_showsTheErrorOnItsField', async () => {
		const register = (): Promise<never> => Promise.reject(new AccessError('email-taken'));
		render(RegisterScreen, { gateway: gatewayWith({ register }) });

		await fillAll();
		await button('Registrati').click();

		await expect
			.element(page.getByLabelText(/^Email/))
			.toHaveAccessibleDescription('Email già esistente.');
	});

	it('submit_emptyForm_sendsNothing', async () => {
		const register = vi.fn<AccessGateway['register']>(() => Promise.resolve());
		render(RegisterScreen, { gateway: gatewayWith({ register }) });

		await button('Registrati').click();

		await expect.element(page.getByText('Inserisci la password.')).toBeVisible();
		expect(register).not.toHaveBeenCalled();
	});
});

describe('CheckEmailScreen', () => {
	it('resend_sent_confirmsAndWaitsBeforeTheNextOne', async () => {
		const resendVerification = (): Promise<void> => Promise.resolve();
		render(CheckEmailScreen, {
			identifier: 'aragorn',
			gateway: gatewayWith({ resendVerification })
		});

		await button('Rinvia email').click();

		await expect.element(page.getByRole('status')).toHaveTextContent('Ti abbiamo scritto di nuovo');
		await expect.element(page.getByRole('button', { name: /Rinvia email tra/ })).toBeDisabled();
	});
});

describe('ForgotPasswordScreen', () => {
	it('submit_anyAddress_goesBackToTheLoginWithTheSameMessage', async () => {
		const requestPasswordReset = vi.fn<AccessGateway['requestPasswordReset']>(() =>
			Promise.resolve()
		);
		render(ForgotPasswordScreen, { gateway: gatewayWith({ requestPasswordReset }) });

		await field('Email').fill('aragorn@esempio.it');
		await button('Invia').click();

		await expect.poll(() => goto.mock.calls).toEqual([['/accedi?avviso=email-inviata']]);
		expect(requestPasswordReset).toHaveBeenCalledWith('aragorn@esempio.it');
	});
});

describe('ResetPasswordScreen', () => {
	it('submit_matchingPasswords_savesThemAndGoesToTheLogin', async () => {
		const resetPassword = vi.fn<AccessGateway['resetPassword']>(() => Promise.resolve());
		render(ResetPasswordScreen, { token: 'abc', gateway: gatewayWith({ resetPassword }) });

		await field('Nuova password').fill('nuova');
		await field('Conferma password').fill('nuova');
		await button('Continua').click();

		await expect.poll(() => goto.mock.calls).toEqual([['/accedi?avviso=password-cambiata']]);
		expect(resetPassword).toHaveBeenCalledWith('abc', 'nuova');
	});

	it('submit_expiredLink_offersANewOne', async () => {
		const resetPassword = (): Promise<never> => Promise.reject(new AccessError('link-expired'));
		render(ResetPasswordScreen, { token: 'abc', gateway: gatewayWith({ resetPassword }) });

		await field('Nuova password').fill('nuova');
		await field('Conferma password').fill('nuova');
		await button('Continua').click();

		await expect.element(page.getByText(EXPIRED_LINK)).toBeVisible();
		await expect
			.element(page.getByRole('link', { name: 'Chiedi un nuovo link' }))
			.toHaveAttribute('href', '/password-dimenticata');
	});

	it('render_withoutToken_showsTheExpiredLink', async () => {
		render(ResetPasswordScreen, { token: '' });

		await expect.element(page.getByText(EXPIRED_LINK)).toBeVisible();
	});
});

describe('ChangePasswordScreen', () => {
	it('submit_validData_sendsItWithTheOtherDevicesToSignOut', async () => {
		const changePassword = vi.fn<AccessGateway['changePassword']>(() => Promise.resolve());
		render(ChangePasswordScreen, { gateway: gatewayWith({ changePassword }) });

		await field('Password attuale').fill('vecchia');
		await field('Nuova password').fill('nuova');
		await field('Conferma password').fill('nuova');
		await button('Continua').click();

		await expect.element(title()).toHaveTextContent('Password aggiornata');
		expect(changePassword).toHaveBeenCalledWith({
			currentPassword: 'vecchia',
			password: 'nuova',
			logoutOthers: true
		});
	});
});

describe('ChangeEmailScreen', () => {
	it('submit_validEmail_saysWhereTheConfirmationWasSent', async () => {
		const changeEmail = (): Promise<void> => Promise.resolve();
		render(ChangeEmailScreen, { gateway: gatewayWith({ changeEmail }) });

		await page.getByLabelText(/^Email/).fill('nuova@esempio.it');
		await button('Continua').click();

		await expect.element(title()).toHaveTextContent('Email di conferma inviata');
		await expect.element(page.getByText(/nuova@esempio\.it/)).toBeVisible();
	});
});

describe('EmailLinkScreen', () => {
	it('open_verifyLink_confirmsOnlyAfterTheClick', async () => {
		const verifyEmail = vi.fn<AccessGateway['verifyEmail']>(() => Promise.resolve());
		render(EmailLinkScreen, {
			purpose: 'verify',
			token: 'abc',
			gateway: gatewayWith({ verifyEmail })
		});
		await expect.element(title()).toHaveTextContent('Verifica dell’indirizzo email');
		expect(verifyEmail).not.toHaveBeenCalled();

		await button('Continua').click();

		await expect.element(title()).toHaveTextContent('Indirizzo email verificato');
		expect(verifyEmail).toHaveBeenCalledWith('abc');
	});

	it('submit_changeLink_showsTheNewAddress', async () => {
		const confirmEmailChange = (): Promise<string> => Promise.resolve('nuova@esempio.it');
		render(EmailLinkScreen, {
			purpose: 'change',
			token: 'abc',
			gateway: gatewayWith({ confirmEmailChange })
		});

		await button('Continua').click();

		await expect.element(page.getByText(/nuova@esempio\.it/)).toBeVisible();
	});
});

describe('EmailLinkScreen with two confirmations', () => {
	it('submit_firstOfTheTwoLinks_asksToOpenTheOther', async () => {
		const confirmEmailChange = (): Promise<null> => Promise.resolve(null);
		render(EmailLinkScreen, {
			purpose: 'change',
			token: 'abc',
			gateway: gatewayWith({ confirmEmailChange })
		});

		await button('Continua').click();

		await expect.element(title()).toHaveTextContent('Manca una conferma');
	});
});

describe('AccessMessage', () => {
	it('redirect_timeElapsed_leavesByItself', async () => {
		render(AccessMessage, {
			title: 'Fatto',
			text: 'Tutto a posto.',
			to: '/accedi',
			action: 'Accedi',
			redirecting: 'Ti porto al login…',
			redirectMs: 1
		});

		await expect.poll(() => goto.mock.calls).toEqual([['/accedi']]);
	});
});

describe('ConfirmPasswordScreen', () => {
	it('submit_wrongPassword_staysOnThePageWithTheError', async () => {
		const confirmPassword = (): Promise<never> => Promise.reject(new AccessError('password-wrong'));
		render(ConfirmPasswordScreen, {
			destination: '/profile',
			gateway: gatewayWith({ confirmPassword })
		});

		await field('Password').fill('sbagliata');
		await button('Continua').click();

		await expect.element(field('Password')).toHaveAccessibleDescription('Password non valida.');
		expect(goto).not.toHaveBeenCalled();
	});

	it('submit_rightPassword_goesBackToTheAction', async () => {
		render(ConfirmPasswordScreen, {
			destination: '/profile',
			gateway: gatewayWith({ confirmPassword: () => Promise.resolve() })
		});

		await field('Password').fill('granpasso');
		await button('Continua').click();

		await expect.poll(() => goto.mock.calls).toEqual([['/profile', { replace: true }]]);
	});
});
