import { describe, expect, it } from 'vitest';
import { joinBoxes, placeBubble, scrollToReveal, type Box } from './placement.js';

const desktop = { width: 1280, height: 800 };
const phone = { width: 390, height: 844 };
const bubble = { width: 400, height: 220 };

describe('placeBubble', () => {
	it.each([
		['below it', { left: 440, top: 100, width: 400, height: 100 }, { left: 440, top: 220 }],
		['at its right', { left: 100, top: 300, width: 300, height: 480 }, { left: 420, top: 300 }],
		['at its left', { left: 900, top: 300, width: 300, height: 480 }, { left: 480, top: 300 }],
		['above it', { left: 100, top: 700, width: 1080, height: 80 }, { left: 440, top: 460 }]
	])('puts the bubble %s when there is room', (_name, anchor, spot) => {
		expect(placeBubble(anchor, bubble, desktop)).toEqual({ at: 'point', ...spot });
	});

	it('uses the corner when the element fills the screen', () => {
		const anchor = { left: 20, top: 50, width: 1240, height: 1400 };

		expect(placeBubble(anchor, bubble, desktop)).toEqual({ at: 'bottom' });
	});

	it('uses the corner when there is nothing to point at', () => {
		expect(placeBubble(null, bubble, desktop)).toEqual({ at: 'bottom' });
	});

	it('stays at the bottom of a phone', () => {
		const anchor = { left: 16, top: 100, width: 358, height: 380 };

		expect(placeBubble(anchor, bubble, phone)).toEqual({ at: 'bottom' });
	});

	it('moves to the top of a phone when it would cover the element', () => {
		const anchor = { left: 16, top: 780, width: 358, height: 52 };

		expect(placeBubble(anchor, bubble, phone)).toEqual({ at: 'top' });
	});
});

describe('placeBubble on a phone held sideways', () => {
	const sideways = { width: 844, height: 390 };

	it.each([
		['the right half', 620, { at: 'bottom', side: 'left' }],
		['the left half', 40, { at: 'bottom' }]
	])('leaves %s free when the element is there', (_name, left, expected) => {
		const anchor = { left, top: 60, width: 200, height: 44 };

		expect(placeBubble(anchor, bubble, sideways)).toEqual(expected);
	});
});

describe('joinBoxes', () => {
	it('covers every element of the step', () => {
		const key = { left: 100, top: 40, width: 44, height: 44 };
		const book = { left: 20, top: 100, width: 600, height: 500 };

		expect(joinBoxes([key, book])).toEqual({ left: 20, top: 40, width: 600, height: 560 });
	});
});

describe('scrollToReveal', () => {
	const small = { width: 320, height: 568 };
	const sideways = { width: 844, height: 390 };
	const box = (top: number, height: number): Box => ({
		left: 16,
		top,
		width: 288,
		height
	});

	it.each([
		['on a desktop', desktop, box(300, 100)],
		['above the bubble of a phone', phone, box(200, 100)],
		['below the bubble of a phone', phone, box(400, 300)],
		['next to the bubble of a phone held sideways', sideways, box(120, 60)]
	])('stays still when the element is already free %s', (_name, viewport, anchor) => {
		expect(scrollToReveal(anchor, bubble, viewport, null)).toBe(0);
	});

	it('shows the end of an element that grew more than the room next to the bubble', () => {
		const scroll = scrollToReveal(box(300, 400), bubble, small, null, true);

		expect(scroll).toBe(384);
	});

	it.each([
		['centers a small element on a desktop', desktop, box(900, 100), null, 550],
		['starts from the top of a tall element on a desktop', desktop, box(300, 700), null, 284],
		['puts a low element below the bubble of a phone', small, box(400, 120), null, 148],
		['puts a high element above the bubble of a phone', small, box(250, 100), null, 34],
		['starts a page of text below the bubble', phone, box(500, 700), box(520, 400), 248],
		['puts the button of a tall card above the bubble', small, box(100, 480), box(520, 50), 254],
		['centers the button of a tall card sideways', sideways, box(100, 480), box(520, 50), 350]
	])('%s', (_name, viewport, anchor, target, scroll) => {
		expect(scrollToReveal(anchor, bubble, viewport, target)).toBe(scroll);
	});
});
