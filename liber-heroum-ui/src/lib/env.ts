import { z } from 'zod';

const envSchema = z.object({
	VITE_KEYCLOAK_URL: z.url(),
	VITE_KEYCLOAK_REALM: z.string().min(1),
	VITE_KEYCLOAK_CLIENT_ID: z.string().min(1),
	VITE_API_BASE_URL: z.url()
});

export type AppEnv = z.infer<typeof envSchema>;

export function parseEnv(source: Record<string, unknown>): AppEnv {
	const result = envSchema.safeParse(source);
	if (!result.success) {
		const problems = result.error.issues
			.map((issue) => `${issue.path.join('.')}: ${issue.message}`)
			.join('; ');
		throw new Error(`Invalid environment variables (${problems}). See .env.example`);
	}
	return result.data;
}

export function parseThemeCookieDomain(value: unknown): string | undefined {
	const result = z.string().trim().min(1).safeParse(value);
	return result.success ? result.data : undefined;
}

export function getThemeCookieDomain(): string | undefined {
	return parseThemeCookieDomain(import.meta.env['VITE_THEME_COOKIE_DOMAIN']);
}

export interface PrivacyContact {
	name: string;
	email: string;
}

const privacyContactSchema = z.object({
	name: z.string().trim().min(1),
	email: z.email()
});

export function parsePrivacyContact(source: Record<string, unknown>): PrivacyContact | undefined {
	const result = privacyContactSchema.safeParse({
		name: source['VITE_PRIVACY_CONTROLLER_NAME'],
		email: source['VITE_PRIVACY_CONTACT_EMAIL']
	});
	return result.success ? result.data : undefined;
}

export function getPrivacyContact(): PrivacyContact | undefined {
	return parsePrivacyContact({ ...import.meta.env });
}

export interface PlanLimits {
	freeMaxCharacters: number;
	freeMaxDiaries: number;
	freeMaxSheets: number;
	premiumMaxSheets: number;
	freeStorage: string;
	premiumStorage: string;
}

export const DEFAULT_PLAN_LIMITS: PlanLimits = {
	freeMaxCharacters: 3,
	freeMaxDiaries: 3,
	freeMaxSheets: 1,
	premiumMaxSheets: 10,
	freeStorage: '100 MB',
	premiumStorage: '5 GB'
};

const limitSchema = z.coerce.number().int().min(1).max(100000);

const storageSchema = z.string().trim().min(1).max(20);

function limitOr(value: unknown, fallback: number): number {
	const result = limitSchema.safeParse(value);
	return result.success ? result.data : fallback;
}

function storageOr(value: unknown, fallback: string): string {
	const result = storageSchema.safeParse(value);
	return result.success ? result.data : fallback;
}

export function parsePlanLimits(source: Record<string, unknown>): PlanLimits {
	return {
		freeMaxCharacters: limitOr(
			source['VITE_FREE_MAX_CHARACTERS'],
			DEFAULT_PLAN_LIMITS.freeMaxCharacters
		),
		freeMaxDiaries: limitOr(
			source['VITE_FREE_MAX_DIARIES_PER_CHARACTER'],
			DEFAULT_PLAN_LIMITS.freeMaxDiaries
		),
		freeMaxSheets: limitOr(
			source['VITE_FREE_MAX_SHEETS_PER_CHARACTER'],
			DEFAULT_PLAN_LIMITS.freeMaxSheets
		),
		premiumMaxSheets: limitOr(
			source['VITE_PREMIUM_MAX_SHEETS_PER_CHARACTER'],
			DEFAULT_PLAN_LIMITS.premiumMaxSheets
		),
		freeStorage: storageOr(source['VITE_FREE_STORAGE'], DEFAULT_PLAN_LIMITS.freeStorage),
		premiumStorage: storageOr(source['VITE_PREMIUM_STORAGE'], DEFAULT_PLAN_LIMITS.premiumStorage)
	};
}

export function getPlanLimits(): PlanLimits {
	return parsePlanLimits({ ...import.meta.env });
}

export const DEFAULT_MAX_BACKGROUND_CHARS = 50000;

const maxBackgroundCharsSchema = z.coerce.number().int().min(1).max(1000000);

export function parseMaxBackgroundChars(value: unknown): number {
	const result = maxBackgroundCharsSchema.safeParse(value);
	return result.success ? result.data : DEFAULT_MAX_BACKGROUND_CHARS;
}

export function getMaxBackgroundChars(): number {
	return parseMaxBackgroundChars(import.meta.env['VITE_MAX_BACKGROUND_CHARS']);
}

let cached: AppEnv | undefined;

export function getEnv(): AppEnv {
	cached ??= parseEnv({ ...import.meta.env });
	return cached;
}
