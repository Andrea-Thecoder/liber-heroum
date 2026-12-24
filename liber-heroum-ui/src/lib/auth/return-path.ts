import { resolve } from '$app/paths';

const RETURN_PARAM = 'ritorno';

function internalPath(value: string, origin: string): string | null {
	const url = URL.canParse(value, origin) ? new URL(value, origin) : null;
	return url?.origin === origin ? `${url.pathname}${url.search}${url.hash}` : null;
}

export function loginPath(returnTo: string, origin: string): string {
	return pathWithReturn(resolve('/accedi'), returnTo, origin);
}

export function confirmPath(returnTo: string, origin: string): string {
	return pathWithReturn(resolve('/conferma-password'), returnTo, origin);
}

export function returnPath(
	url: Pick<URL, 'origin'> & { searchParams: Pick<URLSearchParams, 'get'> }
): string {
	const asked = url.searchParams.get(RETURN_PARAM);
	return (asked === null ? null : internalPath(asked, url.origin)) ?? resolve('/(app)/characters');
}

function pathWithReturn(page: string, returnTo: string, origin: string): string {
	const path = internalPath(returnTo, origin);
	return path === null
		? page
		: `${page}?${new URLSearchParams({ [RETURN_PARAM]: path }).toString()}`;
}
