import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fillText, limitValues } from '#lib/limits/text.js';
import { DEFAULT_LIMITS } from '#lib/limits/values.js';
import { TOUR_ANCHORS, TUTORIAL_CHAPTERS } from './chapters.js';

const steps = TUTORIAL_CHAPTERS.flatMap((chapter) => chapter.steps);
const markup = globSync(['src/lib/components/**/*.svelte', 'src/routes/**/*.svelte'])
	.map((file) => readFileSync(file, 'utf8'))
	.join('\n');

describe('tutorial chapters', () => {
	it.each(steps)('fills every number in the text of $id', ({ text }) => {
		expect(fillText(text, limitValues(DEFAULT_LIMITS))).not.toMatch(/[{}]/);
	});

	it.each(steps)('takes the numbers of $id from the limits, never typed by hand', ({ text }) => {
		expect(text.replace(/\{[^}]*\}/g, '')).not.toMatch(/\d/);
	});

	it.each(TOUR_ANCHORS)('finds the %s anchor in a component', (anchor) => {
		expect(markup).toMatch(new RegExp(`tour[=:][^\\n]*['" ]${anchor}['" ]`));
	});

	it.each(TUTORIAL_CHAPTERS)('opens $id on the page of its first step', ({ home, steps: own }) => {
		expect(own[0]?.route).toBe(home);
	});

	it('gives every step its own id', () => {
		const ids = TUTORIAL_CHAPTERS.map((chapter) => chapter.steps.map((step) => step.id));

		expect(ids.map((list) => new Set(list).size)).toEqual(ids.map((list) => list.length));
	});
});
