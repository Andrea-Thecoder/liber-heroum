export interface Box {
	left: number;
	top: number;
	width: number;
	height: number;
}

export interface Size {
	width: number;
	height: number;
}

export type Placement =
	{ at: 'point'; left: number; top: number } | { at: 'top' | 'bottom'; side?: 'left' };

export const EDGE = 16;
export const GAP = 20;
const TOOLBAR = 80;
const DOCK_WIDTH = 760;
const DOCK_HEIGHT = 520;
const SIDE_WIDTH = 560;

function isDocked(viewport: Size): boolean {
	return viewport.width < DOCK_WIDTH || viewport.height < DOCK_HEIGHT;
}

export function joinBoxes(boxes: readonly Box[]): Box {
	const left = Math.min(...boxes.map((box) => box.left));
	const top = Math.min(...boxes.map((box) => box.top));
	const right = Math.max(...boxes.map((box) => box.left + box.width));
	const bottom = Math.max(...boxes.map((box) => box.top + box.height));
	return { left, top, width: right - left, height: bottom - top };
}

function isBeside(viewport: Size): boolean {
	return isDocked(viewport) && viewport.width >= SIDE_WIDTH;
}

function clamp(value: number, max: number): number {
	return Math.max(EDGE, Math.min(value, max));
}

export function placeBubble(
	anchor: Box | null,
	bubble: Size,
	viewport: Size,
	targetLeft = anchor?.left ?? 0
): Placement {
	if (anchor === null) {
		return { at: 'bottom' };
	}
	const right = anchor.left + anchor.width;
	const bottom = anchor.top + anchor.height;
	if (isDocked(viewport)) {
		if (isBeside(viewport) && targetLeft > viewport.width / 2) {
			return { at: 'bottom', side: 'left' };
		}
		return bottom > viewport.height - bubble.height - EDGE && anchor.top > bubble.height
			? { at: 'top' }
			: { at: 'bottom' };
	}
	const maxLeft = viewport.width - bubble.width - EDGE;
	const maxTop = viewport.height - bubble.height - EDGE;
	const centered = clamp(anchor.left + anchor.width / 2 - bubble.width / 2, maxLeft);
	const level = clamp(anchor.top, maxTop);
	const spots = [
		{ left: centered, top: bottom + GAP },
		{ left: right + GAP, top: level },
		{ left: anchor.left - bubble.width - GAP, top: level },
		{ left: centered, top: anchor.top - bubble.height - GAP }
	];
	const free = spots.find(
		(spot) => spot.left >= EDGE && spot.left <= maxLeft && spot.top >= EDGE && spot.top <= maxTop
	);
	return free === undefined ? { at: 'bottom' } : { at: 'point', ...free };
}

function centered(box: Box, viewport: Size): number {
	return box.top - (viewport.height - box.height) / 2;
}

function isWithin(box: Box, top: number, bottom: number): boolean {
	return box.top >= top && box.top + box.height <= bottom;
}

export function scrollToReveal(
	anchor: Box,
	bubble: Size,
	viewport: Size,
	target: Box | null,
	grown = false
): number {
	const { height } = viewport;
	const isTall = (box: Box): boolean => box.height > height / 2;
	if (!isDocked(viewport)) {
		if (isWithin(anchor, 0, height)) {
			return 0;
		}
		return isTall(anchor) ? anchor.top - EDGE : centered(anchor, viewport);
	}
	if (isBeside(viewport)) {
		const wanted = target ?? anchor;
		if (isTall(wanted)) {
			return wanted.top - TOOLBAR;
		}
		return isWithin(wanted, TOOLBAR, height - EDGE) ? 0 : centered(wanted, viewport);
	}
	const taken = bubble.height + EDGE * 2;
	const free = height - taken;
	const toAbove = (box: Box): number => box.top + box.height - free;
	if (grown && anchor.height > free - TOOLBAR) {
		return toAbove(anchor);
	}
	if (anchor.height > free && target !== null && target.height <= free / 2) {
		return toAbove(target);
	}
	if (isWithin(anchor, 0, free) || isWithin(anchor, taken, height - TOOLBAR)) {
		return 0;
	}
	return anchor.top < taken && anchor.height <= free ? toAbove(anchor) : anchor.top - taken;
}
