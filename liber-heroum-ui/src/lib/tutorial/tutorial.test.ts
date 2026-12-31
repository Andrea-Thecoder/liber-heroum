import { beforeEach, describe, expect, it, vi } from 'vitest';
import { settle } from '#lib/test-support.js';
import type { AccountSettings } from '#lib/settings/settings.js';
import { FIRST_STEPS, TUTORIAL_CHAPTERS } from './chapters.js';
import type { PlaceStore } from './place.js';
import { Tutorial, type SaveProgress } from './tutorial.svelte.js';

vi.mock('#lib/api/index.js', () => ({ getApi: vi.fn() }));
vi.mock('#lib/auth/auth.svelte.js', () => ({ auth: { user: null } }));

const HOME = '/(app)/characters';
const CHARACTER = '/(app)/characters/[characterId]';
const DIARY = '/(app)/diaries/[diaryId]';

const save = vi.fn<SaveProgress>();
const places = { read: vi.fn<PlaceStore['read']>(), write: vi.fn<PlaceStore['write']>() };

function known(settings: AccountSettings, route: string): Tutorial {
	const tutorial = new Tutorial(save, places);
	tutorial.apply(settings);
	tutorial.enter(route);
	return tutorial;
}

function at(step: string, route: string, chapter = FIRST_STEPS.id): Tutorial {
	places.read.mockReturnValue({ chapter, step });
	return known({}, route);
}

describe('Tutorial', () => {
	beforeEach(() => {
		save.mockReset();
		save.mockResolvedValue(undefined);
		places.read.mockReset();
		places.read.mockReturnValue(null);
		places.write.mockReset();
	});

	it('is offered on the characters page to who never saw it', () => {
		const tutorial = known({}, HOME);

		expect(tutorial.offering).toBe(true);
	});

	it('is not offered until the account is known', () => {
		const tutorial = new Tutorial(save, places);

		tutorial.enter(HOME);

		expect(tutorial.offering).toBe(false);
	});

	it('is not offered again after leaving it, and the account remembers', async () => {
		const tutorial = known({}, HOME);

		tutorial.leave();
		await settle();

		expect(tutorial.offering).toBe(false);
		expect(save).toHaveBeenLastCalledWith({ offered: true, done: [] });
	});

	it('starts from the first step', () => {
		const tutorial = known({}, HOME);

		tutorial.start(FIRST_STEPS);

		expect(tutorial.step?.id).toBe('create-character');
		expect(tutorial.offering).toBe(false);
	});

	it.each([
		['goes on when the next page opens', 'open-character', HOME, CHARACTER, 'character-tabs'],
		['skips ahead when a page is opened early', 'create-character', HOME, DIARY, 'write'],
		['goes back with the user', 'write', DIARY, CHARACTER, 'open-diary']
	])('%s', (_name, step, from, to, expected) => {
		const tutorial = at(step, from);

		tutorial.enter(to);

		expect(tutorial.step?.id).toBe(expected);
	});

	it('goes on without the character when its creation is skipped', () => {
		const tutorial = at('create-character', HOME);

		tutorial.skip();

		expect(tutorial.step?.id).toBe('character-tabs');
		expect(tutorial.skipping).toBe(true);
	});

	it('leaves out the steps that only ask to do something after a skip', () => {
		const tutorial = at('create-character', HOME);
		tutorial.skip();

		tutorial.next();

		expect(tutorial.step?.id).toBe('write');
	});

	it('goes back to the skipped step, that can still be done', () => {
		const tutorial = at('create-character', HOME);
		tutorial.skip();

		tutorial.back();

		expect(tutorial.step?.id).toBe('create-character');
		expect(tutorial.skipping).toBe(false);
	});

	it('goes back through the steps told after a skip', () => {
		const tutorial = at('create-character', HOME);
		tutorial.skip();
		tutorial.next();

		tutorial.back();

		expect(tutorial.step?.id).toBe('character-tabs');
	});

	it('stays on the step that is being told when the page changes', () => {
		const tutorial = at('create-character', HOME);
		tutorial.skip();

		tutorial.enter(DIARY);

		expect(tutorial.step?.id).toBe('character-tabs');
	});

	it.each(
		TUTORIAL_CHAPTERS.flatMap(({ id, steps }) =>
			steps
				.filter((step) => step.advance.by !== 'button')
				.map((step) => ({ chapter: id, step: step.id, route: step.route }))
		)
	)('always finds something to go on with after skipping $step in $chapter', (place) => {
		const tutorial = at(place.step, place.route, place.chapter);

		tutorial.skip();

		expect(tutorial.step).not.toBeNull();
	});

	it('hides on other pages and comes back where it was', () => {
		const tutorial = at('format', DIARY);

		tutorial.enter('/(app)/settings');
		const elsewhere = tutorial.step;
		tutorial.enter(DIARY);

		expect(elsewhere).toBeNull();
		expect(tutorial.step?.id).toBe('format');
	});

	it('goes back only to a step that can be seen again on the same page', () => {
		const tutorial = at('open-diary', CHARACTER);

		tutorial.back();

		expect(tutorial.step?.id).toBe('character-tabs');
		expect(tutorial.previous).toBeNull();
	});

	it('marks the chapter as completed after its last step, and the account remembers', async () => {
		const tutorial = at('finish', DIARY);

		tutorial.next();
		await settle();

		expect(tutorial.step).toBeNull();
		expect(tutorial.completed(FIRST_STEPS)).toBe(true);
		expect(save).toHaveBeenLastCalledWith({ offered: true, done: [FIRST_STEPS.id] });
	});

	it('keeps the step on the device and leaves the account alone during the tour', () => {
		const tutorial = at('write', DIARY);

		tutorial.next();

		expect(places.write).toHaveBeenLastCalledWith({ chapter: FIRST_STEPS.id, step: 'format' });
		expect(save).not.toHaveBeenCalled();
	});

	it('forgets the step on the device when it is left', () => {
		const tutorial = at('write', DIARY);

		tutorial.leave();

		expect(places.write).toHaveBeenLastCalledWith(null);
	});

	it('does not write to the account when there is nothing new to remember', () => {
		const tutorial = known({ tutorial: { offered: true, done: [FIRST_STEPS.id] } }, HOME);
		tutorial.start(FIRST_STEPS);

		tutorial.leave();

		expect(save).not.toHaveBeenCalled();
	});

	it.each(TUTORIAL_CHAPTERS)('starts $id from the page where it begins', (chapter) => {
		const tutorial = known({}, '/(app)/guide');

		tutorial.start(chapter);
		tutorial.enter(chapter.home);

		expect(tutorial.step).toEqual(chapter.steps[0]);
	});

	it('counts only the steps that belong to the chapter, not the ones that lead there', () => {
		const leading = at('open-diary', CHARACTER, 'diary');
		const first = at('bookmark', DIARY, 'diary');

		expect(leading.count).toBeNull();
		expect(first.count).toEqual({ position: 1, total: 4 });
	});

	it('does not mark a chapter left before the end', async () => {
		const tutorial = at('finish', DIARY);

		tutorial.leave();
		await settle();

		expect(tutorial.completed(FIRST_STEPS)).toBe(false);
	});

	it('keeps a chapter completed when it is started again and left', () => {
		const tutorial = known({ tutorial: { offered: true, done: [FIRST_STEPS.id] } }, HOME);
		tutorial.start(FIRST_STEPS);

		tutorial.leave();

		expect(tutorial.completed(FIRST_STEPS)).toBe(true);
	});

	it('adds a finished chapter to the ones already completed', () => {
		places.read.mockReturnValue({ chapter: 'account', step: 'look' });
		const tutorial = known(
			{ tutorial: { offered: true, done: [FIRST_STEPS.id] } },
			'/(app)/settings'
		);

		tutorial.next();

		expect(save).toHaveBeenLastCalledWith({ offered: true, done: [FIRST_STEPS.id, 'account'] });
	});

	it('does not overwrite an account it could not read', () => {
		const tutorial = new Tutorial(save, places);
		tutorial.start(FIRST_STEPS);

		tutorial.leave();

		expect(save).not.toHaveBeenCalled();
	});

	it('closes without the mark when the account cannot be saved', async () => {
		save.mockRejectedValueOnce(new Error('offline'));
		const tutorial = at('finish', DIARY);

		tutorial.next();
		await settle();

		expect(tutorial.step).toBeNull();
		expect(tutorial.offering).toBe(false);
		expect(tutorial.completed(FIRST_STEPS)).toBe(false);
	});
});
