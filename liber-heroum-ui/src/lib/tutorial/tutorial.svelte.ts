import { getApi } from '#lib/api/index.js';
import { auth } from '#lib/auth/auth.svelte.js';
import { saveSettings } from '#lib/settings/api.js';
import type { AccountSettings } from '#lib/settings/settings.js';
import {
	TUTORIAL_CHAPTERS,
	TUTORIAL_HOME,
	type TutorialChapter,
	type TutorialStep
} from './chapters.js';
import { DevicePlace, type PlaceStore, type TutorialPlace } from './place.js';
import { progressFromSettings, TUTORIAL_SETTING, type TutorialProgress } from './progress.js';

export type SaveProgress = (progress: TutorialProgress) => Promise<unknown>;

export class Tutorial {
	private progress = $state.raw<TutorialProgress | null>(null);
	private place = $state.raw<TutorialPlace | null>(null);
	private route = $state<string | null>(null);

	readonly chapter = $derived<TutorialChapter | null>(
		TUTORIAL_CHAPTERS.find((chapter) => chapter.id === this.place?.chapter) ?? null
	);
	readonly index = $derived(
		this.chapter?.steps.findIndex((step) => step.id === this.place?.step) ?? -1
	);
	readonly step = $derived.by<TutorialStep | null>(() => {
		const step = this.chapter?.steps[this.index];
		return step?.route === this.route || this.skipping ? (step ?? null) : null;
	});
	readonly skipping = $derived(this.place?.skipped !== undefined);
	readonly offering = $derived(
		this.progress?.offered === false && this.place === null && this.route === TUTORIAL_HOME
	);
	readonly previous = $derived.by<TutorialStep | null>(() => {
		const before = this.chapter?.steps.slice(0, this.index) ?? [];
		const from = before.findIndex((step) => step.id === this.place?.skipped);
		return (
			before.findLast((step, index) =>
				from !== -1 && index > from
					? step.doing !== true
					: step.route === this.route && (index === from || step.advance.by === 'button')
			) ?? null
		);
	});

	readonly opener = $derived.by<TutorialStep | null>(() => {
		const before = this.chapter?.steps[this.index - 1];
		return before?.route === this.route && before.advance.by === this.step?.anchor ? before : null;
	});

	readonly count = $derived.by<{ position: number; total: number } | null>(() => {
		if (this.chapter === null || this.step === null || this.step.setup === true) {
			return null;
		}
		const counted = this.chapter.steps.filter((step) => step.setup !== true);
		return { position: counted.indexOf(this.step) + 1, total: counted.length };
	});
	readonly last = $derived(this.index === (this.chapter?.steps.length ?? 0) - 1);

	constructor(
		private readonly save: SaveProgress,
		private readonly places: PlaceStore
	) {}

	apply(settings: AccountSettings): void {
		this.progress = progressFromSettings(settings);
		this.place = this.places.read();
	}

	start(chapter: TutorialChapter): void {
		const first = chapter.steps[0];
		if (first !== undefined) {
			this.goTo(chapter, first);
		}
	}

	next(): void {
		if (this.chapter === null) {
			return;
		}
		const following = this.chapter.steps
			.slice(this.index + 1)
			.find((step) => !this.skipping || step.doing !== true);
		if (following === undefined) {
			this.close(this.chapter.id);
			return;
		}
		this.goTo(this.chapter, following, this.place?.skipped);
	}

	skip(): void {
		if (this.place !== null) {
			this.moveTo({ ...this.place, skipped: this.place.step });
			this.next();
		}
	}

	back(): void {
		if (this.chapter !== null && this.previous !== null) {
			const again = this.previous.id === this.place?.skipped;
			this.goTo(this.chapter, this.previous, again ? undefined : this.place?.skipped);
		}
	}

	reopen(): void {
		if (this.chapter !== null && this.opener !== null) {
			this.goTo(this.chapter, this.opener);
		}
	}

	leave(): void {
		this.close(null);
	}

	completed(chapter: TutorialChapter): boolean {
		return this.progress?.done.includes(chapter.id) ?? false;
	}

	enter(route: string | null): void {
		const { chapter, index } = this;
		const told = this.skipping && chapter?.steps[index]?.route !== this.route;
		this.route = route;
		if (chapter === null || told || chapter.steps[index]?.route === route) {
			return;
		}
		const target =
			chapter.steps.slice(index).find((step) => step.route === route) ??
			chapter.steps.slice(0, index).findLast((step) => step.route === route);
		if (target !== undefined) {
			this.goTo(chapter, target);
		}
	}

	private close(finished: string | null): void {
		this.moveTo(null);
		const before = this.progress;
		if (before === null) {
			return;
		}
		const added = finished !== null && !before.done.includes(finished) ? [finished] : [];
		if (before.offered && added.length === 0) {
			return;
		}
		const reached = { offered: true, done: [...before.done, ...added] };
		this.progress = { ...before, offered: true };
		this.save(reached)
			.then(() => {
				this.progress = reached;
			})
			.catch(() => undefined);
	}

	private goTo(chapter: TutorialChapter, step: TutorialStep, skipped?: string): void {
		this.moveTo({ chapter: chapter.id, step: step.id, skipped });
	}

	private moveTo(place: TutorialPlace | null): void {
		this.place = place;
		this.places.write(place);
	}
}

export const tutorial = new Tutorial(
	(progress) => saveSettings(getApi(), { [TUTORIAL_SETTING]: progress }),
	new DevicePlace(() => auth.user?.sub ?? '')
);
