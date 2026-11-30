import type { PlanLimits } from '#lib/env.js';

export type LimitedItem = 'characters' | 'diaries' | 'sheets';

function limitFor(item: LimitedItem, premium: boolean, limits: PlanLimits): number | undefined {
	switch (item) {
		case 'characters':
			return premium ? undefined : limits.freeMaxCharacters;
		case 'diaries':
			return premium ? undefined : limits.freeMaxDiaries;
		case 'sheets':
			return premium ? limits.premiumMaxSheets : limits.freeMaxSheets;
	}
}

export function reachedLimit(
	item: LimitedItem,
	premium: boolean | null,
	count: number | undefined,
	limits: PlanLimits
): number | undefined {
	if (premium === null || count === undefined) {
		return undefined;
	}
	const limit = limitFor(item, premium, limits);
	return limit !== undefined && count >= limit ? limit : undefined;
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
