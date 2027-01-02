export const PUBLIC_PAGES = ['/', '/piani', '/faq', '/contatti', '/feedback', '/privacy'] as const;

const TITLE = 'Liber Heroum - Le cronache dei tuoi eroi';
const DESCRIPTION =
	'Scrivi le cronache dei tuoi personaggi in un diario da sfogliare come un libro, dal computer o dal telefono.';
const IMAGE = {
	path: '/anteprima.jpg',
	width: '1200',
	height: '630',
	alt: 'Liber Heroum, le cronache dei tuoi eroi: sigillo rosso con una penna d’oca e le lettere L e H'
};

export function siteUrl(env: Record<string, string | undefined>): string | undefined {
	const value = env['VITE_SITE_URL'];
	return value === undefined || value === '' ? undefined : new URL(value).origin;
}

export function sharingTags(site: string | undefined): string {
	const text = {
		'og:type': 'website',
		'og:site_name': 'Liber Heroum',
		'og:locale': 'it_IT',
		'og:title': TITLE,
		'og:description': DESCRIPTION
	};
	const image =
		site === undefined
			? {}
			: {
					'og:image': `${site}${IMAGE.path}`,
					'og:image:type': 'image/jpeg',
					'og:image:width': IMAGE.width,
					'og:image:height': IMAGE.height,
					'og:image:alt': IMAGE.alt
				};
	const card = `<meta name="twitter:card" content="${site === undefined ? 'summary' : 'summary_large_image'}" />`;
	const tags = Object.entries({ ...text, ...image }).map(
		([property, content]) => `<meta property="${property}" content="${content}" />`
	);
	return [...tags, card].join('\n');
}

export function withSharingTags(html: string, site: string | undefined): string {
	return html.replace('</head>', () => `${sharingTags(site)}\n</head>`);
}

export function sitemap(site: string): string {
	const pages = PUBLIC_PAGES.map((page) => `\t<url><loc>${site}${page}</loc></url>`);
	return [
		'<?xml version="1.0" encoding="UTF-8"?>',
		'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
		...pages,
		'</urlset>',
		''
	].join('\n');
}

export function withSitemap(robots: string, site: string): string {
	return `${robots.trimEnd()}\n\nSitemap: ${site}/sitemap.xml\n`;
}
