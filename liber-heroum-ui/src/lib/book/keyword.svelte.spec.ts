import { Editor, type JSONContent } from '@tiptap/core';
import { describe, expect, it, onTestFinished } from 'vitest';
import '../../routes/layout.css';
import { diaryExtensions, proseExtensions } from './extensions.js';
import { limitKeywords, NO_SELECTION_MESSAGE, toggleKeyword } from './keyword.js';
import { prependToEditor } from './pagination.js';
import { doc } from './test-support.js';
import { required } from '#lib/test-support.js';

const MARK = [{ type: 'keyword' }];

function make(content: string | JSONContent, extensions = diaryExtensions()): Editor {
	const element = document.createElement('div');
	document.body.append(element);
	const editor = new Editor({ element, extensions, content });
	onTestFinished(() => {
		editor.destroy();
		element.remove();
	});
	return editor;
}

function keywords(editor: Editor): string[] {
	return Array.from(editor.view.dom.querySelectorAll('mark[data-keyword]')).map(
		(node) => node.textContent
	);
}

function numbered(count: number, prefix: string): JSONContent {
	return {
		type: 'doc',
		content: Array.from({ length: count }, (_, index) => ({
			type: 'paragraph',
			content: [{ type: 'text', text: `${prefix}${String(index + 1)}`, marks: MARK }]
		}))
	};
}

describe('keyword mark', () => {
	it('marks only the selected words and saves a plain mark in the content', () => {
		const editor = make(doc('il 5 marzo 1999 pioveva'));
		editor.commands.setTextSelection({ from: 6, to: 11 });

		const problem = toggleKeyword(editor);

		expect(problem).toBeNull();
		expect(editor.getJSON().content[0]?.content).toEqual([
			{ type: 'text', text: 'il 5 ' },
			{ type: 'text', text: 'marzo', marks: MARK },
			{ type: 'text', text: ' 1999 pioveva' }
		]);
	});

	it('is one keyword even when a part of it is bold', () => {
		const editor = make('<p>5 <strong>marzo</strong> 1999</p>');
		editor.commands.selectAll();

		toggleKeyword(editor);

		expect(keywords(editor)).toEqual(['5 marzo 1999']);
	});

	it('goes away from the whole keyword with the cursor inside it', () => {
		const editor = make('<p>il <mark data-keyword>5 marzo</mark> pioveva</p>');
		editor.commands.setTextSelection(7);

		toggleKeyword(editor);

		expect(keywords(editor)).toEqual([]);
	});

	it('takes the same room on the page as the plain words', () => {
		const editor = make(doc('il 5 marzo 1999 pioveva'));
		editor.view.dom.classList.add('diary-prose');
		const room = (): number[] => {
			const range = document.createRange();
			range.selectNodeContents(editor.view.dom);
			const { width, height } = range.getBoundingClientRect();
			return [width, height, editor.view.dom.scrollWidth, editor.view.dom.scrollHeight];
		};
		const plain = room();
		editor.commands.setTextSelection({ from: 4, to: 16 });

		toggleKeyword(editor);

		expect(keywords(editor)).toEqual(['5 marzo 1999']);
		expect(room()).toEqual(plain);
	});

	it('drops its glow while it is selected and the page has the focus', () => {
		const editor = make('<p>il <mark data-keyword>5 marzo</mark> pioveva</p>');
		editor.view.dom.classList.add('diary-prose');
		const glow = (): string =>
			getComputedStyle(required(editor.view.dom.querySelector('mark'), 'Parola chiave'))
				.backgroundImage;
		const unselected = glow();
		editor.view.focus();

		editor.commands.setTextSelection({ from: 5, to: 8 });

		expect(unselected).toContain('radial-gradient');
		expect(glow()).toBe('none');
	});

	it('does not grow with the words typed after it', () => {
		const editor = make('<p><mark data-keyword>marzo</mark></p>');
		editor.commands.focus('end');

		editor.view.dispatch(editor.state.tr.insertText(' pioveva'));

		expect(keywords(editor)).toEqual(['marzo']);
		expect(editor.getText()).toBe('marzo pioveva');
	});

	it.each([
		['nothing', { from: 3, to: 3 }],
		['only a space', { from: 5, to: 6 }]
	])('asks to select some text with %s selected', (_case, selection) => {
		const editor = make(doc('ciao come'));
		editor.commands.setTextSelection(selection);

		expect(toggleKeyword(editor)).toBe(NO_SELECTION_MESSAGE);
		expect(keywords(editor)).toEqual([]);
	});

	it('refuses a keyword that is too long', () => {
		const editor = make(doc('a'.repeat(101)));
		editor.commands.selectAll();

		expect(toggleKeyword(editor)).toBe('Una parola chiave può avere al massimo 100 caratteri.');
		expect(keywords(editor)).toEqual([]);
	});

	it('refuses one keyword more than a page can have', () => {
		const editor = make('<p>ultima</p>');
		prependToEditor(editor, numbered(20, 'k'), null);
		const end = editor.state.doc.content.size - 1;
		editor.commands.setTextSelection({ from: end - 6, to: end });

		expect(toggleKeyword(editor)).toBe('Una pagina può avere al massimo 20 parole chiave.');
		expect(keywords(editor)).toHaveLength(20);
	});

	it('stays within the length when text is written inside it', () => {
		const editor = make(`<p><mark data-keyword>${'a'.repeat(100)}</mark></p>`);
		editor.view.dispatch(editor.state.tr.insertText('bbb', 50));

		expect(keywords(editor)[0]).toHaveLength(100);
		expect(editor.getText()).toHaveLength(103);
	});

	it('keeps the text but not the keywords over the limit when text comes from the page before', () => {
		const editor = make(numbered(15, 'vecchia'));

		prependToEditor(editor, numbered(10, 'nuova'), null);

		expect(keywords(editor)).toHaveLength(20);
		expect(editor.getText()).toContain('vecchia15');
	});

	it('does not exist in the story of the character', () => {
		const editor = make('<p>il <mark data-keyword>5 marzo</mark></p>', proseExtensions());

		expect(editor.getJSON()).toEqual({
			...doc('il 5 marzo'),
			content: [expect.objectContaining({ content: [{ type: 'text', text: 'il 5 marzo' }] })]
		});
	});
});

describe('limitKeywords', () => {
	it('takes the mark away from the keywords over the limit and keeps the other marks', () => {
		const page = numbered(20, 'k');
		const extra: JSONContent = {
			type: 'paragraph',
			content: [{ type: 'text', text: 'oltre', marks: [{ type: 'bold' }, ...MARK] }]
		};

		const limited = limitKeywords({ ...page, content: [...(page.content ?? []), extra] });

		expect(limited.content?.slice(0, 20)).toEqual(page.content);
		expect(limited.content?.[20]?.content).toEqual([
			{ type: 'text', text: 'oltre', marks: [{ type: 'bold' }] }
		]);
	});
});
