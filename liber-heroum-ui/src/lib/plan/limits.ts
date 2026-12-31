import type { Limits } from '#lib/limits/values.js';

export type LimitedItem = 'characters' | 'diaries' | 'sheets';

const PLAN_FIELDS = {
	characters: 'maxCharacters',
	diaries: 'maxDiariesPerCharacter',
	sheets: 'maxSheetsPerCharacter'
} as const satisfies Record<LimitedItem, keyof Limits['plans']['free']>;

export function reachedLimit(
	item: LimitedItem,
	premium: boolean | null,
	count: number | undefined,
	plans: Limits['plans']
): number | undefined {
	if (premium === null || count === undefined) {
		return undefined;
	}
	const limit = plans[premium ? 'premium' : 'free'][PLAN_FIELDS[item]];
	return limit !== null && count >= limit ? limit : undefined;
}

function countOf(value: number, one: string, many: string): string {
	return value === 1 ? one : `${String(value)} ${many}`;
}

export function limitDescription(item: LimitedItem, limit: number, premium: boolean): string {
	const plan = premium ? 'Il tuo piano' : 'Il piano gratuito';
	switch (item) {
		case 'characters':
			return `${plan} permette fino a ${countOf(limit, 'un personaggio', 'personaggi')}. Elimina quello che non ti serve più per crearne un altro.`;
		case 'diaries':
			return `${plan} permette fino a ${countOf(limit, 'un diario', 'diari')} per personaggio. Elimina quello che non ti serve più per rilegarne un altro.`;
		case 'sheets':
			return `${plan} permette fino a ${countOf(limit, 'una scheda', 'schede')} per personaggio. Elimina quella che non ti serve più per caricarne un’altra.`;
	}
}
