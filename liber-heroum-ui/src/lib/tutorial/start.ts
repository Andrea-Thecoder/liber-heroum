import { goto } from '$app/navigation';
import { resolve } from '$app/paths';
import { areaChoice } from '#lib/characters/area.svelte.js';
import type { TutorialChapter } from './chapters.js';
import { tutorial } from './tutorial.svelte.js';

export async function startChapter(chapter: TutorialChapter): Promise<void> {
	areaChoice.select('characters');
	tutorial.start(chapter);
	await goto(resolve(chapter.home));
}
