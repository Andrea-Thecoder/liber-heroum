import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { loadEnv, type Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';
import tailwindcss from '@tailwindcss/vite';
import staticAdapter from '@sveltejs/adapter-static';
import type { Adapter } from '@sveltejs/kit';
import { sveltekit } from '@sveltejs/kit/vite';
import { headersFile, securityHeaders, siteOrigins } from './src/hosting/security-headers.js';
import { sitemap, siteUrl, withSharingTags, withSitemap } from './src/hosting/site-sharing.js';

// pdf.js carica da solo i suoi file di supporto (motore degli script dei moduli, font, decodificatori
// di immagini): li serviamo da /pdfjs/ in sviluppo e li copiamo nella build.
function pdfjsAssets(): Plugin {
	const root = path.resolve('node_modules/pdfjs-dist');
	const folders = ['wasm', 'standard_fonts', 'cmaps', 'iccs'];
	const types: Record<string, string> = {
		'.js': 'text/javascript',
		'.wasm': 'application/wasm'
	};

	function walk(folder: string): string[] {
		return readdirSync(folder).flatMap((name) => {
			const full = path.join(folder, name);
			return statSync(full).isDirectory() ? walk(full) : [full];
		});
	}

	function served(): Map<string, string> {
		return new Map(
			folders.flatMap((folder) =>
				walk(path.join(root, folder)).map((file): [string, string] => [
					path.relative(root, file).split(path.sep).join('/'),
					file
				])
			)
		);
	}

	return {
		name: 'pdfjs-assets',
		configureServer(server) {
			const files = served();
			server.middlewares.use('/pdfjs/', (request, response, next) => {
				const file = files.get(
					decodeURIComponent((request.url ?? '').split('?')[0] ?? '').slice(1)
				);
				if (file === undefined) {
					next();
					return;
				}
				response.setHeader('Content-Type', types[path.extname(file)] ?? 'application/octet-stream');
				response.end(readFileSync(file));
			});
		},
		generateBundle() {
			if (this.environment.name !== 'client') {
				return;
			}
			for (const [name, file] of served()) {
				this.emitFile({ type: 'asset', fileName: `pdfjs/${name}`, source: readFileSync(file) });
			}
		}
	};
}

const FALLBACK = 'index.html';

function siteHeaders(): Record<string, string> {
	return securityHeaders(
		readFileSync(path.join('build', FALLBACK), 'utf8'),
		siteOrigins(loadEnv('production', process.cwd(), 'VITE_'))
	);
}

function editBuilt(file: string, edit: (content: string) => string): void {
	const target = path.join('build', file);
	writeFileSync(target, edit(readFileSync(target, 'utf8')));
}

function shareSite(): void {
	const site = siteUrl(loadEnv('production', process.cwd(), 'VITE_'));
	editBuilt(FALLBACK, (html) => withSharingTags(html, site));
	if (site !== undefined) {
		writeFileSync(path.join('build', 'sitemap.xml'), sitemap(site));
		editBuilt('robots.txt', (robots) => withSitemap(robots, site));
	}
}

function siteAdapter(): Adapter {
	const adapter = staticAdapter({ fallback: FALLBACK });
	return {
		...adapter,
		async adapt(builder) {
			await adapter.adapt(builder);
			shareSite();
			writeFileSync(path.join('build', '_headers'), headersFile(siteHeaders()));
		}
	};
}

// L'anteprima di SvelteKit rigenera la pagina con uno script diverso da quello pubblicato: qui si
// serve la pagina della build, con le stesse intestazioni del sito online.
function publishedPage(): Plugin {
	return {
		name: 'published-page',
		configurePreviewServer(server) {
			const headers = new Map(Object.entries(siteHeaders()));
			const page = readFileSync(path.join('build', FALLBACK));
			server.middlewares.use((request, response, next) => {
				response.setHeaders(headers);
				if (request.headers.accept?.includes('text/html') !== true) {
					next();
					return;
				}
				response.setHeader('Content-Type', 'text/html; charset=utf-8');
				response.end(page);
			});
		}
	};
}

export default defineConfig({
	plugins: [
		pdfjsAssets(),
		publishedPage(),
		tailwindcss(),
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: siteAdapter()
		})
	],
	server: {
		port: 5173,
		strictPort: true
	},
	test: {
		expect: { requireAssertions: true },
		projects: [
			{
				extends: './vite.config.ts',
				test: {
					name: 'client',
					browser: {
						enabled: true,
						provider: playwright(),
						instances: [{ browser: 'chromium', headless: true }]
					},
					include: ['src/**/*.svelte.{test,spec}.{js,ts}']
				}
			},

			{
				extends: './vite.config.ts',
				test: {
					name: 'server',
					environment: 'node',
					include: ['src/**/*.{test,spec}.{js,ts}'],
					exclude: ['src/**/*.svelte.{test,spec}.{js,ts}']
				}
			}
		]
	}
});
