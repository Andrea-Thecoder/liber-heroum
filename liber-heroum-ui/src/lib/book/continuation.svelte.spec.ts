import { Editor, type JSONContent } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';
import '../../routes/layout.css';
import { withoutEmptySigns } from './continuation.js';
import { diaryExtensions } from './extensions.js';
import { BODY_HEIGHT } from './layout.js';
import { prependDoc, splitOverflow, type Overflow } from './pagination.js';

const created: { editor: Editor; host: HTMLElement }[] = [];

function text(value: string, marks?: string[]): JSONContent {
	return marks === undefined
		? { type: 'text', text: value }
		: { type: 'text', text: value, marks: marks.map((type) => ({ type })) };
}

function paragraph(value: string, attrs?: Record<string, unknown>): JSONContent {
	return {
		type: 'paragraph',
		...(attrs === undefined ? {} : { attrs: { textAlign: null, ...attrs } }),
		content: [text(value)]
	};
}

function doc(...content: JSONContent[]): JSONContent {
	return { type: 'doc', content };
}

function make(...content: JSONContent[]): Editor {
	const host = document.createElement('div');
	host.style.cssText = `width:378px;height:${String(BODY_HEIGHT)}px;--lh:36px;--diary-font:'Georgia';--diary-size:20px;`;
	document.body.append(host);
	const editor = new Editor({
		element: host,
		extensions: diaryExtensions(),
		content: doc(...content),
		editorProps: { attributes: { class: 'diary-prose' } }
	});
	created.push({ editor, host });
	return editor;
}

function split(editor: Editor): Overflow {
	const found = splitOverflow(editor, BODY_HEIGHT);
	if (found === null) {
		throw new Error('the page does not overflow');
	}
	return found;
}

function blocks(content: JSONContent): JSONContent[] {
	return content.content ?? [];
}

function texts(content: JSONContent): string[] {
	return blocks(content).map((block) => (block.content ?? []).map((node) => node.text).join(''));
}

function json(editor: Editor): JSONContent {
	return withoutEmptySigns(editor.getJSON());
}

function words(count: number, name = 'parola'): string {
	return Array.from({ length: count }, (_, index) => `${name}${String(index)}`).join(' ');
}

afterEach(() => {
	for (const { editor, host } of created.splice(0)) {
		editor.destroy();
		host.remove();
	}
});

describe('cutting a paragraph', () => {
	it('gives the same code to the two halves', () => {
		const editor = make(paragraph(words(200)));

		const { rest } = split(editor);

		const link: unknown = blocks(json(editor))[0]?.attrs?.['continues'];
		expect(link).toMatch(/^[0-9a-f]{8}$/);
		expect(blocks(rest)[0]?.attrs?.['continued']).toBe(link);
	});

	it('gives no code when the page ends between two paragraphs', () => {
		const editor = make(...Array.from({ length: 17 }, (_, i) => paragraph(`riga ${String(i)}`)));

		const { rest } = split(editor);

		expect(JSON.stringify([json(editor), rest])).not.toContain('continue');
	});

	it('gives no code when a word longer than a line is cut in the middle', () => {
		const editor = make(paragraph('a'.repeat(2000)));

		const { rest } = split(editor);

		expect(JSON.stringify([json(editor), rest])).not.toContain('continue');
	});

	it('gives no code to a paragraph of a quote', () => {
		const editor = make({ type: 'blockquote', content: [paragraph(words(200))] });

		const { rest } = split(editor);

		expect(JSON.stringify([json(editor), rest])).not.toContain('continue');
	});
});

describe('joining a paragraph', () => {
	it('makes it whole again when more text pushes its second half', () => {
		const original = words(150);
		const editor = make(paragraph(original));
		const second = prependDoc(doc(paragraph('Dopo')), split(editor).rest);
		editor.commands.insertContentAt(0, paragraph('Prima'));

		const joined = prependDoc(second, split(editor).rest);

		const [first, half] = texts(json(editor));
		expect(first).toBe('Prima');
		expect(texts(joined)).toHaveLength(2);
		expect(`${half ?? ''}${texts(joined)[0] ?? ''}`).toBe(original);
		expect(blocks(joined)[0]?.attrs?.['continued']).toBe(
			blocks(json(editor))[1]?.attrs?.['continues']
		);
	});

	it('keeps the link with the page after when the middle page is cut again', () => {
		const editor = make(paragraph(words(200), { continued: 'aaaaaaaa', continues: 'bbbbbbbb' }));

		const { rest } = split(editor);

		expect(blocks(json(editor))[0]?.attrs?.['continued']).toBe('aaaaaaaa');
		expect(blocks(rest)[0]?.attrs?.['continues']).toBe('bbbbbbbb');
	});

	it.each([
		['the codes differ', { continues: 'aaaaaaaa' }, { continued: 'bbbbbbbb' }],
		['only the first half has a code', { continues: 'aaaaaaaa' }, {}],
		['only the second half has a code', {}, { continued: 'aaaaaaaa' }],
		[
			'the halves are aligned differently',
			{ continues: 'aaaaaaaa' },
			{ continued: 'aaaaaaaa', textAlign: 'center' }
		]
	])('keeps two paragraphs and drops the codes when %s', (_, left, right) => {
		const result = prependDoc(doc(paragraph('casa', right)), doc(paragraph('verso ', left)));

		expect(texts(result)).toEqual(['verso ', 'casa']);
		expect(JSON.stringify(result)).not.toContain('continue');
	});

	it('puts a space between two words written at the end and at the start of the pages', () => {
		const result = prependDoc(
			doc(paragraph('casa', { continued: 'aaaaaaaa' })),
			doc(paragraph('vedere', { continues: 'aaaaaaaa' }))
		);

		expect(texts(result)).toEqual(['vedere casa']);
	});

	it('keeps two paragraphs when their keywords would become one too long', () => {
		const half = (sign: string): JSONContent => ({
			type: 'paragraph',
			attrs: { [sign]: 'aaaaaaaa' },
			content: [text(`${'a'.repeat(59)}-`, ['keyword'])]
		});

		const result = prependDoc(doc(half('continued')), doc(half('continues')));

		expect(blocks(result)).toHaveLength(2);
	});

	it('passes the link on when only a space moves', () => {
		const result = prependDoc(
			doc(paragraph('casa', { continued: 'bbbbbbbb' })),
			doc(paragraph(' ', { continued: 'aaaaaaaa', continues: 'bbbbbbbb' }))
		);

		expect(result).toEqual(doc(paragraph('casa', { continued: 'aaaaaaaa' })));
	});
});

describe('writing in a cut paragraph', () => {
	function cursorAt(editor: Editor, position: number): void {
		editor.commands.setTextSelection(position);
	}

	it('drops the code when Enter is pressed at the end of the first half', () => {
		const editor = make(paragraph('verso', { continues: 'aaaaaaaa' }));
		cursorAt(editor, 6);

		editor.commands.splitBlock();
		editor.commands.insertContent('Nuovo');

		expect(texts(json(editor))).toEqual(['verso', 'Nuovo']);
		expect(JSON.stringify(json(editor))).not.toContain('continue');
	});

	it('leaves the code to the part that still touches the other page', () => {
		const editor = make(paragraph('verso casa', { continued: 'aaaaaaaa', continues: 'bbbbbbbb' }));
		cursorAt(editor, 7);

		editor.commands.splitBlock();

		expect(blocks(json(editor)).map(({ attrs }) => attrs)).toEqual([
			{ textAlign: null, continued: 'aaaaaaaa' },
			{ textAlign: null, continues: 'bbbbbbbb' }
		]);
	});

	it('does not take codes from pasted text', () => {
		const editor = make(paragraph('x'));

		editor.commands.setContent('<p continues="aaaaaaaa" continued="boh">incollato</p>');

		expect(JSON.stringify(json(editor))).not.toContain('continue');
	});
});
