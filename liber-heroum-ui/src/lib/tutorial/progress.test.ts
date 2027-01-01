import { describe, expect, it } from 'vitest';
import { NO_PROGRESS, progressFromSettings } from './progress.js';

describe('progressFromSettings', () => {
	it('reads the saved progress', () => {
		const saved = { offered: true, done: ['first-steps'] };

		expect(progressFromSettings({ tutorial: saved })).toEqual(saved);
	});

	it.each([
		['nothing', undefined],
		['a text', 'x'],
		['null', null],
		['wrong fields', { offered: 'yes', done: 3 }]
	])('starts from scratch when the account holds %s', (_name, tutorial) => {
		expect(progressFromSettings({ tutorial })).toEqual(NO_PROGRESS);
	});
});
