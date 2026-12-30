import '../../../routes/layout.css';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ScrollIcon from './ScrollIcon.svelte';

describe('ScrollIcon', () => {
	it('is announced as a parchment scroll', () => {
		const { container } = render(ScrollIcon, {});

		expect(container.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe(
			'Un rotolo di pergamena'
		);
	});
});
