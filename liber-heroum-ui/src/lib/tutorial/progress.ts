import type { AccountSettings } from '#lib/settings/settings.js';
import { z } from '#lib/zod.js';

export const TUTORIAL_SETTING = 'tutorial';

const progressSchema = z.object({
	offered: z.boolean().catch(false),
	done: z.array(z.string()).catch([])
});

export type TutorialProgress = z.infer<typeof progressSchema>;

export const NO_PROGRESS: TutorialProgress = { offered: false, done: [] };

export function progressFromSettings(settings: AccountSettings): TutorialProgress {
	const read = progressSchema.safeParse(settings[TUTORIAL_SETTING]);
	return read.success ? read.data : NO_PROGRESS;
}
