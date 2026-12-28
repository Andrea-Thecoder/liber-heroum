export type LoginNotice = 'email-inviata' | 'password-cambiata';

const LOGIN_NOTICES: Record<LoginNotice, string> = {
	'email-inviata': 'Riceverai a breve una email con maggiori istruzioni.',
	'password-cambiata': 'La tua password è stata aggiornata.'
};

export function loginNotice(url: { searchParams: Pick<URLSearchParams, 'get'> }): string | null {
	const value = url.searchParams.get('avviso');
	return value === 'email-inviata' || value === 'password-cambiata' ? LOGIN_NOTICES[value] : null;
}

export function linkToken(url: Pick<URL, 'hash'>): string {
	return new URLSearchParams(url.hash.slice(1)).get('token') ?? '';
}
