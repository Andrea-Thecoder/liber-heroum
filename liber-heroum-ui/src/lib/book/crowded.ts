function keyOf(diaryId: string): string {
	return `lh.crowded:${diaryId}`;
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
