import type { TourAnchor } from './chapters.js';

export function findAnchor(anchor: TourAnchor): HTMLElement | null {
	const candidates = document.querySelectorAll<HTMLElement>(`[data-tour~="${anchor}"]`);
	return [...candidates].find((element) => element.getClientRects().length > 0) ?? null;
}

export function modalOpen(): boolean {
	return document.querySelector('dialog:modal') !== null;
}

export function isPinned(element: HTMLElement): boolean {
	const { position } = getComputedStyle(element);
	if (position === 'fixed' || position === 'sticky') {
		return true;
	}
	return element.parentElement !== null && isPinned(element.parentElement);
}

export function isWriting(): boolean {
	const active = document.activeElement;
	return (
		active instanceof HTMLInputElement ||
		(active instanceof HTMLElement && active.isContentEditable)
	);
}
