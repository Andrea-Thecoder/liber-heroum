import { page, userEvent } from 'vitest/browser';
import { Editor } from '@tiptap/core';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import '../../../routes/layout.css';
import { diaryExtensions } from '#lib/book/extensions.js';
import { NO_SELECTION_MESSAGE } from '#lib/book/keyword.js';
import { doc } from '#lib/book/test-support.js';
import EditorToolbar from './EditorToolbar.svelte';

function openToolbar(
	change?: (editor: Editor) => void,
	onkeywordrefused?: (message: string) => void
): Editor {
	const element = document.createElement('div');
	document.body.append(element);
	const editor = new Editor({ element, extensions: diaryExtensions(), content: doc('ciao') });
	onTestFinished(() => {
		editor.destroy();
		element.remove();
	});
	editor.commands.selectAll();
	change?.(editor);
	render(EditorToolbar, { editor, touched: 0, onkeywordrefused });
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

	it.each([
		{ keys: '{Control>}k{/Control}', applied: 'keyword' },
		{ keys: '{Control>}{Alt>}1{/Alt}{/Control}', applied: 'title' },
		{ keys: '{Control>}b{/Control}', applied: 'bold' },
		{ keys: '{Control>}i{/Control}', applied: 'italic' },
		{ keys: '{Control>}u{/Control}', applied: 'underline' },
		{ keys: '{Control>}{Shift>}8{/Shift}{/Control}', applied: 'bulletList' },
		{ keys: '{Control>}{Shift>}7{/Shift}{/Control}', applied: 'orderedList' },
		{ keys: '{Control>}{Shift>}b{/Shift}{/Control}', applied: 'blockquote' },
		{ keys: '{Control>}{Shift>}e{/Shift}{/Control}', applied: { textAlign: 'center' } },
		{ keys: '{Control>}{Shift>}r{/Shift}{/Control}', applied: { textAlign: 'right' } }
	])('applies $applied with $keys', async ({ keys, applied }) => {
		const editor = openToolbar(undefined, vi.fn());
		editor.view.focus();

		await userEvent.keyboard(keys);

		expect(editor.isActive(applied as string)).toBe(true);
	});

	it('draws the separator line with Ctrl+Alt+R', async () => {
		const editor = openToolbar();
		editor.view.focus();

		await userEvent.keyboard('{Control>}{Alt>}r{/Alt}{/Control}');

		expect(editor.view.dom.querySelectorAll('hr')).toHaveLength(1);
	});

	it('explains why Ctrl+K cannot mark a keyword without a selection', async () => {
		const refused = vi.fn();
		const editor = openToolbar((opened) => opened.commands.setTextSelection(1), refused);
		editor.view.focus();

		await userEvent.keyboard('{Control>}k{/Control}');

		expect(refused).toHaveBeenCalledWith(NO_SELECTION_MESSAGE);
	});

	it('leaves Ctrl+K to the browser outside the page', async () => {
		const editor = openToolbar(undefined, vi.fn());
		editor.view.dom.blur();

		await userEvent.keyboard('{Control>}k{/Control}');

		expect(editor.isActive('keyword')).toBe(false);
	});

	it('picks a color with the keyboard alone', async () => {
		const editor = openToolbar();
		editor.view.focus();

		await userEvent.keyboard('{Control>}{Alt>}c{/Alt}{/Control}');
		await expect.element(page.getByRole('button', { name: 'Colore automatico' })).toHaveFocus();
		await userEvent.keyboard('{Tab}{Enter}');

		expect(editor.isActive('textColor', { color: 'red' })).toBe(true);
	});

	it('goes back to the page when Escape closes the colors', async () => {
		const editor = openToolbar();
		editor.view.focus();
		await userEvent.keyboard('{Control>}{Alt>}c{/Alt}{/Control}');
		await expect.element(page.getByRole('button', { name: 'Colore automatico' })).toHaveFocus();

		await userEvent.keyboard('{Escape}');

		await expect
			.element(page.getByRole('group', { name: 'Scegli il colore' }))
			.not.toBeInTheDocument();
		await expect.poll(() => editor.isFocused).toBe(true);
	});

	it.each([
		{ tool: 'Grassetto', shown: 'Grassetto Ctrl+B' },
		{ tool: 'Ripeti', shown: 'Ripeti Ctrl+Shift+Z' }
	])('shows name and shortcut with the mouse over $tool', async ({ tool, shown }) => {
		await page.viewport(1280, 800);
		openToolbar();

		await page.getByRole('button', { name: tool, exact: true }).hover({ force: true });

		await expect
			.poll(() => document.querySelector('[data-tooltip]')?.textContent.trim().replace(/\s+/g, ' '))
			.toBe(shown);
	});
});
