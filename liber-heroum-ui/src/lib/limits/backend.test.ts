import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { required } from '#lib/test-support.js';
import { DEFAULT_LIMITS } from './values.js';

const UNITS: Readonly<Record<string, number>> = { KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3 };

function backendFile(path: string): string {
	return readFileSync(
		new URL(`../../../../liber-heroum-api/src/main/${path}`, import.meta.url),
		'utf8'
	);
}

const properties = new Map(
	backendFile('resources/application.properties')
		.split(/\r?\n/)
		.map((line) => line.split('='))
		.map(([key, value]) => [key ?? '', (value ?? '').trim()] as const)
);

function setting(key: string): string {
	return required(properties.get(key));
}

function bytes(size: string): number {
	const match = required(/^(\d+) ?(KB|MB|GB)$/.exec(size));
	return Number(match[1]) * required(UNITS[required(match[2])]);
}

function constant(path: string, name: string): number {
	const match = new RegExp(`${name} = (\\d+);`).exec(backendFile(`java/it/liberheroum/${path}`));
	return Number(required(match, name)[1]);
}

describe('limits used until the API answers', () => {
	it('are the ones the API enforces by default', () => {
		expect(DEFAULT_LIMITS).toEqual({
			plans: {
				free: {
					maxCharacters: Number(setting('app.plan.free.max-characters')),
					maxDiariesPerCharacter: Number(setting('app.plan.free.max-diaries-per-character')),
					maxSheetsPerCharacter: Number(setting('app.plan.free.max-sheets-per-character')),
					maxStorageBytes: bytes(setting('app.plan.free.max-storage'))
				},
				premium: {
					maxCharacters: null,
					maxDiariesPerCharacter: null,
					maxSheetsPerCharacter: Number(setting('app.plan.premium.max-sheets-per-character')),
					maxStorageBytes: bytes(setting('app.plan.premium.max-storage'))
				}
			},
			diary: {
				maxPages: constant('services/DiaryPageService.java', 'MAX_PAGES'),
				maxTags: constant('services/DiaryPageTagService.java', 'MAX_TAGS_PER_DIARY'),
				maxTagLength: constant('dto/diary_page_tag/UpdateDiaryPageTagDTO.java', 'MAX_TAG_LENGTH'),
				maxKeywordsPerPage: constant('config/DiaryPageConfig.java', 'maxKeywordsPerPage'),
				maxKeywordLength: constant('config/DiaryPageConfig.java', 'maxKeywordLength')
			},
			background: { maxTextLength: Number(setting('app.character-background.max-text-length')) },
			upload: { maxFileBytes: bytes(setting('spring.servlet.multipart.max-file-size')) },
			feedback: {
				maxFiles: Number(setting('app.feedback.max-files')),
				maxTotalBytes: bytes(setting('app.feedback.max-total-file-size'))
			}
		});
	});

	it('let a file of the maximum size fit in a whole request', () => {
		const request = bytes(setting('spring.servlet.multipart.max-request-size'));

		expect(request).toBeGreaterThan(DEFAULT_LIMITS.upload.maxFileBytes);
	});
});
