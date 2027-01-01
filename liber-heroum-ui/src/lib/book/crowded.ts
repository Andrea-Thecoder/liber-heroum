const KEY_PREFIX = 'lh.crowded:';

function keyOf(diaryId: string): string {
	return `${KEY_PREFIX}${diaryId}`;
}

export function crowdedPages(diaryId: string): number[] {
	try {
		const stored: unknown = JSON.parse(localStorage.getItem(keyOf(diaryId)) ?? '[]');
		return Array.isArray(stored)
			? stored.filter((page): page is number => Number.isInteger(page))
			: [];
	} catch {
		return [];
	}
}

export function rememberCrowded(diaryId: string, pages: number[]): void {
	try {
		if (pages.length === 0) {
			localStorage.removeItem(keyOf(diaryId));
		} else {
			localStorage.setItem(keyOf(diaryId), JSON.stringify(pages));
		}
	} catch {
		return;
	}
}

export function forgetCrowded(): void {
	try {
		const keys = Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index));
		for (const key of keys) {
			if (key?.startsWith(KEY_PREFIX) === true) {
				localStorage.removeItem(key);
			}
		}
	} catch {
		return;
	}
}
