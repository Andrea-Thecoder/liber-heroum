import { modalOpen } from './anchor.js';
import type { TourAnchor } from './chapters.js';

const OPEN = 'data-tour-open';
const LOCKED = 'data-tour-lock';
const USABLE = `[${OPEN}], [data-notice]`;
const FOCUSABLE =
	'a[href], button:not([disabled]), input:not([disabled]), [contenteditable="true"], [tabindex="0"]';

export function isUsable(target: EventTarget | null): boolean {
	return target instanceof Element && target.closest(USABLE) !== null;
}

export class PageLock {
	private opened = new Set<Element>();
	private engaged = false;

	constructor(private readonly guide: () => HTMLElement | null) {}

	engage(allowed: readonly TourAnchor[]): void {
		const wanted = new Set<Element>(
			allowed.flatMap((anchor) => [...document.querySelectorAll(`[data-tour~="${anchor}"]`)])
		);
		this.opened.forEach((element) => {
			if (!wanted.has(element)) {
				element.removeAttribute(OPEN);
			}
		});
		wanted.forEach((element) => {
			element.setAttribute(OPEN, '');
		});
		this.opened = wanted;
		if (!this.engaged) {
			this.engaged = true;
			document.documentElement.setAttribute(LOCKED, '');
			window.addEventListener('click', this.stopClick, true);
			window.addEventListener('keydown', this.stopKey, true);
			window.addEventListener('focusin', this.holdFocus, true);
		}
	}

	release(): void {
		this.opened.forEach((element) => {
			element.removeAttribute(OPEN);
		});
		this.opened.clear();
		this.engaged = false;
		document.documentElement.removeAttribute(LOCKED);
		window.removeEventListener('click', this.stopClick, true);
		window.removeEventListener('keydown', this.stopKey, true);
		window.removeEventListener('focusin', this.holdFocus, true);
	}

	private readonly stopClick = (event: Event): void => {
		if (!isUsable(event.target) && !modalOpen()) {
			event.preventDefault();
			event.stopImmediatePropagation();
		}
	};

	private readonly holdFocus = (event: Event): void => {
		if (!isUsable(event.target) && !modalOpen()) {
			this.guide()?.focus({ preventScroll: true });
		}
	};

	private readonly stopKey = (event: KeyboardEvent): void => {
		if (modalOpen()) {
			return;
		}
		if (event.key === 'Tab') {
			this.moveFocus(event);
		} else if (event.key === 'Escape' || !isUsable(event.target)) {
			event.stopImmediatePropagation();
		}
	};

	private moveFocus(event: KeyboardEvent): void {
		if (event.target instanceof HTMLElement && event.target.isContentEditable) {
			return;
		}
		const stops = [...document.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
			(element) => isUsable(element) && element.getClientRects().length > 0
		);
		const current = stops.findIndex((element) => element === document.activeElement);
		const following = event.shiftKey ? (current === -1 ? 0 : current) - 1 : current + 1;
		event.preventDefault();
		stops.at(following % stops.length)?.focus();
	}
}
