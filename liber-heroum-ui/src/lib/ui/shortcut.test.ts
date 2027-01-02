import { afterEach, describe, expect, it, vi } from 'vitest';
import { ariaShortcut, matchesShortcut, shortcutLabel } from './shortcut.js';

const LINUX = 'Mozilla/5.0 (X11; Linux x86_64) Chrome/140.0.0.0';
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0.0.0';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/140.0.0.0';

function useSystem(userAgent: string): void {
	vi.stubGlobal('navigator', { userAgent });
}

function pressed(keys: Partial<KeyboardEvent>): KeyboardEvent {
	return {
		key: '',
		code: '',
		ctrlKey: false,
		metaKey: false,
		altKey: false,
		shiftKey: false,
		...keys
	} as KeyboardEvent;
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('shortcut names', () => {
	it.each([
		{ system: 'Linux', userAgent: LINUX, label: 'Ctrl+Alt+K', aria: 'Control+Alt+k' },
		{ system: 'Windows', userAgent: WINDOWS, label: 'Ctrl+Alt+K', aria: 'Control+Alt+k' },
		{ system: 'Mac', userAgent: MAC, label: '⌥⌘K', aria: 'Meta+Alt+k' }
	])('are the ones of $system', ({ userAgent, label, aria }) => {
		useSystem(userAgent);

		const names = [shortcutLabel('Mod-Alt-k'), ariaShortcut('Mod-Alt-k')];

		expect(names).toEqual([label, aria]);
	});
});

describe('matchesShortcut', () => {
	it.each([
		{ keys: 'Ctrl+K', event: { key: 'k', ctrlKey: true }, expected: true },
		{ keys: 'Ctrl+K with caps lock', event: { key: 'K', ctrlKey: true }, expected: true },
		{ keys: 'K alone', event: { key: 'k' }, expected: false },
		{ keys: 'Ctrl+Shift+K', event: { key: 'K', ctrlKey: true, shiftKey: true }, expected: false },
		{ keys: 'Ctrl+Alt+K', event: { key: 'k', ctrlKey: true, altKey: true }, expected: false }
	])('answers $expected to $keys for Mod-k', ({ event, expected }) => {
		useSystem(LINUX);

		const matched = matchesShortcut(pressed(event), 'Mod-k');

		expect(matched).toBe(expected);
	});

	it('recognizes the key that Option turns into another character on a Mac', () => {
		useSystem(MAC);
		const event = pressed({ key: 'ç', code: 'KeyC', metaKey: true, altKey: true });

		const matched = matchesShortcut(event, 'Mod-Alt-c');

		expect(matched).toBe(true);
	});
});
