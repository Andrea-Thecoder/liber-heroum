import { z } from '#lib/zod.js';

const KILOBYTE = 1024;
const MEGABYTE = KILOBYTE * 1024;
const GIGABYTE = MEGABYTE * 1024;

const amount = z.number().int().positive();

const planSchema = z.object({
	maxCharacters: amount.nullable(),
	maxDiariesPerCharacter: amount.nullable(),
	maxSheetsPerCharacter: amount,
	maxStorageBytes: amount
});

export const limitsSchema = z.object({
	plans: z.object({ free: planSchema, premium: planSchema }),
	diary: z.object({
		maxPages: amount,
		maxTags: amount,
		maxTagLength: amount,
		maxKeywordsPerPage: amount,
		maxKeywordLength: amount
	}),
	background: z.object({ maxTextLength: amount }),
	upload: z.object({ maxFileBytes: amount }),
	feedback: z.object({ maxFiles: amount, maxTotalBytes: amount })
});

export type Limits = z.infer<typeof limitsSchema>;

export const DEFAULT_LIMITS: Limits = {
	plans: {
		free: {
			maxCharacters: 3,
			maxDiariesPerCharacter: 3,
			maxSheetsPerCharacter: 1,
			maxStorageBytes: 100 * MEGABYTE
		},
		premium: {
			maxCharacters: null,
			maxDiariesPerCharacter: null,
			maxSheetsPerCharacter: 10,
			maxStorageBytes: 5 * GIGABYTE
		}
	},
	diary: {
		maxPages: 100,
		maxTags: 10,
		maxTagLength: 30,
		maxKeywordsPerPage: 20,
		maxKeywordLength: 100
	},
	background: { maxTextLength: 50000 },
	upload: { maxFileBytes: 10 * MEGABYTE },
	feedback: { maxFiles: 3, maxTotalBytes: 5 * MEGABYTE }
};
