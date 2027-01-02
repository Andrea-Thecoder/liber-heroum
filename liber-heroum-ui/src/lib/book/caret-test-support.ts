import type { Editor } from '@tiptap/core';
import { Selection } from '@tiptap/pm/state';
import { expect } from 'vitest';
import { userEvent, type Locator } from 'vitest/browser';
import { required } from '#lib/test-support.js';

export type CaretEdge = 'Home' | 'End';

function stateOf(textbox: Locator): Editor['state'] {
	const element = textbox.element() as HTMLElement & { editor?: Editor };
	return required(element.editor, 'Editor').state;
}

function isCaretAt(textbox: Locator, edge: CaretEdge): boolean {
	const { doc, selection } = stateOf(textbox);
	return selection.eq(edge === 'Home' ? Selection.atStart(doc) : Selection.atEnd(doc));
}

export function caretLine(textbox: Locator): string {
	return stateOf(textbox).selection.$from.parent.textContent;
}

export async function moveCaret(textbox: Locator, edge: CaretEdge): Promise<void> {
	await expect
		.poll(
			async () => {
				await userEvent.keyboard(`{Control>}{${edge}}{/Control}`);
				return isCaretAt(textbox, edge);
			},
			{ timeout: 5000 }
		)
		.toBe(true);
}
