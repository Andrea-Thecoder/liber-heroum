import { z } from '#lib/zod.js';
import { TUTORIAL_CHAPTERS } from './chapters.js';

const STORAGE_KEY = 'lh.tutorial';

const placeSchema = z.object({
	chapter: z.string(),
	step: z.string(),
	skipped: z.string().optional()
});
const storedSchema = placeSchema.extend({ user: z.string() });

export type TutorialPlace = z.infer<typeof placeSchema>;

export interface PlaceStore {
	read(): TutorialPlace | null;
	write(place: TutorialPlace | null): void;
}

function exists(place: TutorialPlace): boolean {
	return TUTORIAL_CHAPTERS.some(
		(chapter) =>
			chapter.id === place.chapter && chapter.steps.some((step) => step.id === place.step)
	);
}

export function forgetPlace(): void {
	try {
		localStorage.removeItem(STORAGE_KEY);
	} catch {
		return;
	}
}

export class DevicePlace implements PlaceStore {
	constructor(private readonly user: () => string) {}

	read(): TutorialPlace | null {
		try {
			const stored = storedSchema.parse(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null'));
			const { user, ...place } = stored;
			return user === this.user() && exists(place) ? place : null;
		} catch {
			return null;
		}
	}

	write(place: TutorialPlace | null): void {
		if (place === null) {
			forgetPlace();
			return;
		}
		try {
			localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...place, user: this.user() }));
		} catch {
			return;
		}
	}
}
