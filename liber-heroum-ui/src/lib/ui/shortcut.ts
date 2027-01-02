const SYMBOLS: Readonly<Record<string, string>> = { Alt: '⌥', Shift: '⇧', Mod: '⌘' };
const MAC_ORDER = ['Alt', 'Shift', 'Mod'];
const MODIFIERS = ['Mod', 'Alt', 'Shift'];

export function isMac(): boolean {
	return /Mac|iPhone|iPad/.test(navigator.userAgent);
}

function partsOf(shortcut: string): { modifiers: string[]; key: string } {
	const parts = shortcut.split('-');
	return {
		modifiers: MODIFIERS.filter((modifier) => parts.includes(modifier)),
		key: parts.at(-1) ?? ''
	};
}

export function shortcutKeys(shortcut: string): string[] {
	const { modifiers, key } = partsOf(shortcut);
	const named = isMac()
		? MAC_ORDER.filter((modifier) => modifiers.includes(modifier)).map(
				(modifier) => SYMBOLS[modifier] ?? modifier
			)
		: modifiers.map((modifier) => (modifier === 'Mod' ? 'Ctrl' : modifier));
	return [...named, key.toUpperCase()];
}

export function shortcutLabel(shortcut: string): string {
	return shortcutKeys(shortcut).join(isMac() ? '' : '+');
}

export function ariaShortcut(shortcut: string): string {
	const { modifiers, key } = partsOf(shortcut);
	const mod = isMac() ? 'Meta' : 'Control';
	return [...modifiers.map((modifier) => (modifier === 'Mod' ? mod : modifier)), key].join('+');
}

export function matchesShortcut(event: KeyboardEvent, shortcut: string): boolean {
	const { modifiers, key } = partsOf(shortcut);
	const mac = isMac();
	return (
		(mac ? event.metaKey : event.ctrlKey) &&
		!(mac ? event.ctrlKey : event.metaKey) &&
		event.altKey === modifiers.includes('Alt') &&
		event.shiftKey === modifiers.includes('Shift') &&
		(event.key.toLowerCase() === key || (mac && event.code === `Key${key.toUpperCase()}`))
	);
}
