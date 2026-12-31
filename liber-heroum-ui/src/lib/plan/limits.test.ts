import { describe, expect, it } from 'vitest';
import { DEFAULT_LIMITS } from '#lib/limits/values.js';
import { limitDescription, reachedLimit, type LimitedItem } from './limits.js';

describe('reachedLimit', () => {
	it.each<[LimitedItem, number, number]>([
		['characters', 3, 3],
		['diaries', 4, 3],
		['sheets', 1, 1]
	])('gives the free limit of the %s when there are %i of them', (item, count, limit) => {
		expect(reachedLimit(item, false, count, DEFAULT_LIMITS.plans)).toBe(limit);
	});

	it.each<LimitedItem>(['characters', 'diaries', 'sheets'])(
		'says nothing for %s under the free limit',
		(item) => {
			expect(reachedLimit(item, false, 0, DEFAULT_LIMITS.plans)).toBeUndefined();
		}
	);

	it.each<LimitedItem>(['characters', 'diaries'])('has no limit of %s for premium', (item) => {
		expect(reachedLimit(item, true, 500, DEFAULT_LIMITS.plans)).toBeUndefined();
	});

	it('gives the premium limit of the sheets', () => {
		expect(reachedLimit('sheets', true, 10, DEFAULT_LIMITS.plans)).toBe(10);
	});

	it('says nothing while the plan is not known yet', () => {
		expect(reachedLimit('characters', null, 30, DEFAULT_LIMITS.plans)).toBeUndefined();
	});

	it('uses the configured limits', () => {
		const limits = {
			...DEFAULT_LIMITS.plans,
			free: { ...DEFAULT_LIMITS.plans.free, maxCharacters: 5 }
		};

		expect([
			reachedLimit('characters', false, 4, limits),
			reachedLimit('characters', false, 5, limits)
		]).toEqual([undefined, 5]);
	});
});

describe('limitDescription', () => {
	it.each<[LimitedItem, number, boolean, string]>([
		[
			'characters',
			3,
			false,
			'Il piano gratuito permette fino a 3 personaggi. Elimina quello che non ti serve più per crearne un altro.'
		],
		[
			'diaries',
			3,
			false,
			'Il piano gratuito permette fino a 3 diari per personaggio. Elimina quello che non ti serve più per rilegarne un altro.'
		],
		[
			'sheets',
			1,
			false,
			'Il piano gratuito permette fino a una scheda per personaggio. Elimina quella che non ti serve più per caricarne un’altra.'
		],
		[
			'sheets',
			10,
			true,
			'Il tuo piano permette fino a 10 schede per personaggio. Elimina quella che non ti serve più per caricarne un’altra.'
		]
	])('explains the limit of the %s', (item, limit, premium, text) => {
		expect(limitDescription(item, limit, premium)).toBe(text);
	});
});
