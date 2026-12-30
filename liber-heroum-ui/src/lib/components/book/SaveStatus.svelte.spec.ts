import { page } from 'vitest/browser';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { SaveState } from '#lib/book/book.svelte.js';
import '../../../routes/layout.css';
import SaveStatus from './SaveStatus.svelte';

const labels: [SaveState, string][] = [
	['saved', 'Salvato'],
	['pending', 'Da salvare'],
	['saving', 'Salvataggio…'],
	['unsaved', 'Non salvato'],
	['offline', 'Offline'],
	['conflict', 'Conflitto']
];

describe('SaveStatus', () => {
	it.each(labels)('says %s in words', async (state, label) => {
		render(SaveStatus, { state });

		await expect.element(page.getByRole('status')).toHaveTextContent(label);
	});
});
