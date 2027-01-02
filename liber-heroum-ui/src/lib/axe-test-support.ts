import axe from 'axe-core';

const WCAG_A_AND_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

export interface AccessibilityProblem {
	id: string;
	where: string[];
}

export async function accessibilityProblems(theme: string): Promise<AccessibilityProblem[]> {
	const root = document.documentElement;
	const before = root.getAttribute('data-theme');
	root.setAttribute('data-theme', theme);
	await Promise.all(document.getAnimations().map((animation) => animation.finished.catch(() => 0)));
	const { violations } = await axe.run(document.body, {
		runOnly: WCAG_A_AND_AA,
		resultTypes: ['violations']
	});
	root.setAttribute('data-theme', before ?? theme);
	return violations.map(({ id, nodes }) => ({
		id,
		where: nodes.map(({ html, failureSummary }) => `${html.slice(0, 160)} ${failureSummary ?? ''}`)
	}));
}
