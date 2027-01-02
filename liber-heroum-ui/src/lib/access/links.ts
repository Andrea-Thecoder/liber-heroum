export type LoginNotice = 'email-inviata' | 'password-cambiata' | 'password-cambiata-dispositivi';

export const DEVICES_STILL_CONNECTED =
	'La tua password è stata aggiornata, ma non è stato possibile scollegare gli altri dispositivi.';

const LOGIN_NOTICES: Record<LoginNotice, string> = {
	'email-inviata': 'Riceverai a breve un’email con maggiori istruzioni.',
	'password-cambiata': 'La tua password è stata aggiornata.',
	'password-cambiata-dispositivi': DEVICES_STILL_CONNECTED
};

function isLoginNotice(value: string): value is LoginNotice {
	return Object.hasOwn(LOGIN_NOTICES, value);
}

export function loginNotice(url: { searchParams: Pick<URLSearchParams, 'get'> }): string | null {
	const value = url.searchParams.get('avviso');
	return value !== null && isLoginNotice(value) ? LOGIN_NOTICES[value] : null;
}

export function linkToken(url: Pick<URL, 'hash'>): string {
	return new URLSearchParams(url.hash.slice(1)).get('token') ?? '';
}
