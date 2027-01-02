import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
	PUBLIC_PAGES,
	sharingTags,
	sitemap,
	siteUrl,
	withSharingTags,
	withSitemap
} from './site-sharing.js';

const site = 'https://liber.test';

describe('siteUrl', () => {
	it('keeps only the origin of the address', () => {
		expect(siteUrl({ VITE_SITE_URL: 'https://liber.test/' })).toBe(site);
	});

	it('is missing when the address is not set or empty', () => {
		expect([siteUrl({}), siteUrl({ VITE_SITE_URL: '' })]).toEqual([undefined, undefined]);
	});
});

describe('sharingTags', () => {
	it('points at the preview image with its full address and describes it', () => {
		const tags = sharingTags(site);

		expect(tags).toContain('property="og:image" content="https://liber.test/anteprima.jpg"');
		expect(tags).toContain('property="og:image:alt"');
		expect(tags).toContain('content="summary_large_image"');
		expect(existsSync('static/anteprima.jpg')).toBe(true);
	});

	it('leaves the image out when the address of the site is unknown', () => {
		const tags = sharingTags(undefined);

		expect(tags).toContain('property="og:title"');
		expect(tags).not.toContain('og:image');
	});
});

describe('withSharingTags', () => {
	it('adds the tags inside the head and keeps the rest of the page', () => {
		const html = withSharingTags('<head><meta charset="utf-8" /></head><body></body>', site);

		expect(html).toMatch(/^<head><meta charset="utf-8" \/>[\s\S]*og:title[\s\S]*<\/head><body>/);
	});
});

describe('sitemap', () => {
	it('lists every public page with its full address', () => {
		const xml = sitemap(site);

		const addresses = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, address]) => address);

		expect(addresses).toEqual(PUBLIC_PAGES.map((page) => `${site}${page}`));
	});

	it('never lists a page that robots.txt keeps out', () => {
		const robots = readFileSync('static/robots.txt', 'utf8');

		const excluded = [...robots.matchAll(/^Disallow: (.+)$/gm)].map(([, path = '']) => path);
		const conflicts = PUBLIC_PAGES.filter((page) => excluded.some((path) => page.startsWith(path)));

		expect(excluded).not.toHaveLength(0);
		expect(conflicts).toEqual([]);
	});
});

describe('withSitemap', () => {
	it('tells the address of the sitemap after the rules', () => {
		expect(withSitemap('User-agent: *\nDisallow: /accedi\n', site)).toBe(
			'User-agent: *\nDisallow: /accedi\n\nSitemap: https://liber.test/sitemap.xml\n'
		);
	});
});
