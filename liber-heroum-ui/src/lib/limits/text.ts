import { formatBytes } from '#lib/plan/storage.js';
import { siteLimits } from './limits.svelte.js';
import type { Limits } from './values.js';

export type TextValues = Readonly<Record<string, number | string>>;

const PLACEHOLDER = /\{(\w+)(?:\|([^|}]*)\|([^}]*))?\}/g;

const UNLIMITED = 'illimitati';

function unknownPlaceholder(key: string): never {
	throw new Error(`Segnaposto sconosciuto: ${key}`);
}

export function limitValues(limits: Limits = siteLimits.value): TextValues {
	const { free, premium } = limits.plans;
	return {
		freeMaxCharacters: free.maxCharacters ?? UNLIMITED,
		freeMaxDiaries: free.maxDiariesPerCharacter ?? UNLIMITED,
		freeMaxSheets: free.maxSheetsPerCharacter,
		freeStorage: formatBytes(free.maxStorageBytes),
		premiumMaxSheets: premium.maxSheetsPerCharacter,
		premiumStorage: formatBytes(premium.maxStorageBytes),
		maxPages: limits.diary.maxPages,
		maxTags: limits.diary.maxTags,
		maxTagLength: limits.diary.maxTagLength,
		maxKeywordsPerPage: limits.diary.maxKeywordsPerPage,
		maxKeywordLength: limits.diary.maxKeywordLength,
		maxBackgroundChars: limits.background.maxTextLength,
		maxSheetSize: formatBytes(limits.upload.maxFileBytes),
		maxShots: limits.feedback.maxFiles,
		maxShotsSize: formatBytes(limits.feedback.maxTotalBytes)
	};
}

function written(value: number | string): string {
	return typeof value === 'number' ? new Intl.NumberFormat('it-IT').format(value) : value;
}

export function fillText(
	text: string,
	values: TextValues = limitValues(),
	onUnknown: (key: string) => never = unknownPlaceholder
): string {
	return text.replace(
		PLACEHOLDER,
		(_match, key: string, singular: string | undefined, plural: string | undefined) => {
			const value = values[key] ?? onUnknown(key);
			if (singular === undefined || plural === undefined) {
				return written(value);
			}
			return `${written(value)} ${value === 1 ? singular : plural}`;
		}
	);
}
