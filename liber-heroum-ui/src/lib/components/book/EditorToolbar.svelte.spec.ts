import { page } from 'vitest/browser';
import { Editor } from '@tiptap/core';
import { describe, expect, it, onTestFinished } from 'vitest';
import { render } from 'vitest-browser-svelte';
import '../../../routes/layout.css';
import { diaryExtensions } from '#lib/book/extensions.js';
import { doc } from '#lib/book/test-support.js';
import EditorToolbar from './EditorToolbar.svelte';

function openToolbar(change?: (editor: Editor) => void): Editor {
	const element = document.createElement('div');
	document.body.append(element);
	const editor = new Editor({ element, extensions: diaryExtensions(), content: doc('ciao') });
	onTestFinished(() => {
		editor.destroy();
		element.remove();
	});
	editor.commands.selectAll();
	change?.(editor);
	render(EditorToolbar, { editor, touched: 0 });
	return editor;
}

async function press(name: string): Promise<void> {
	await page.getByRole('button', { name, exact: true }).click();
}

describe('EditorToolbar', () => {
	it.each([
		{ tool: 'Corsivo', applied: 'italic' },
		{ tool: 'Sottolineato', applied: 'underline' },
		{ tool: 'Elenco puntato', applied: 'bulletList' },
		{ tool: 'Elenco numerato', applied: 'orderedList' },
		{ tool: 'Citazione', applied: 'blockquote' },
		{ tool: 'Centra', applied: { textAlign: 'center' } },
		{ tool: 'Allinea a destra', applied: { textAlign: 'right' } }
	])('applies $tool to the selected text', async ({ tool, applied }) => {
		const editor = openToolbar();

		await press(tool);

		expect(editor.isActive(applied as string)).toBe(true);
	});

	it('colors the selected text with the color chosen', async () => {
		const editor = openToolbar();
		await press('Colore del testo');

		await press('Blu');

		expect(editor.isActive('textColor', { color: 'blue' })).toBe(true);
	});

	it.each(['Blu', 'Colore automatico'])('takes the color away with %s', async (choice) => {
		const editor = openToolbar((opened) => opened.commands.setTextColor('blue'));
		await press('Colore del testo');

		await press(choice);

		expect(editor.isActive('textColor')).toBe(false);
	});

	it('has no keyword button where keywords do not exist', async () => {
		openToolbar();

		await expect.element(page.getByRole('button', { name: 'Grassetto' })).toBeVisible();
		await expect
			.element(page.getByRole('button', { name: 'Segna come parola chiave' }))
			.not.toBeInTheDocument();
	});

	it('takes back the last change with Annulla', async () => {
		const editor = openToolbar((opened) => opened.commands.toggleBold());

		await press('Annulla');

		expect(editor.isActive('bold')).toBe(false);
	});
});
