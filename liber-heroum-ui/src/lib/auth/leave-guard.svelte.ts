import { countDrafts } from '#lib/book/draft.js';
import { auth } from './auth.svelte.js';

export const SAVE_BEFORE_LEAVING = 8000;

export class LeaveGuard {
	asking = $state(false);
	leaving = $state(false);

	private readonly savers: (() => Promise<boolean>)[] = [];

	register(save: () => Promise<boolean>): () => void {
		this.savers.push(save);
		return () => {
			this.savers.splice(this.savers.indexOf(save), 1);
		};
	}

	async logout(): Promise<void> {
		const saved = await Promise.all(this.savers.map((save) => this.inTime(save())));
		if (saved.every(Boolean) && (await countDrafts()) === 0) {
			await this.leave();
			return;
		}
		this.asking = true;
	}

	stay(): void {
		this.asking = false;
	}

	async leave(): Promise<void> {
		this.asking = false;
		this.leaving = true;
		await auth.logout();
	}

	private async inTime(save: Promise<boolean>): Promise<boolean> {
		let timer: ReturnType<typeof setTimeout> | undefined;
		const late = new Promise<boolean>((resolve) => {
			timer = setTimeout(() => {
				resolve(false);
			}, SAVE_BEFORE_LEAVING);
		});
		const saved = await Promise.race([save, late]);
		clearTimeout(timer);
		return saved;
	}
}

export const leaveGuard = new LeaveGuard();
