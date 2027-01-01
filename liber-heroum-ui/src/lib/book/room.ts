import { Editor, type JSONContent } from '@tiptap/core';
import { Transform } from '@tiptap/pm/transform';
import type { Node as ProseNode } from '@tiptap/pm/model';
import { TextSelection, type EditorState, type Transaction } from '@tiptap/pm/state';
import { diaryExtensions } from './extensions.js';
import { isBlankDoc, overflows, prependDoc, splitOverflow } from './pagination.js';

const BLOCKS_PER_PAGE = 24;
const WORD_SEARCH = 60;

export type Following = (offset: number) => JSONContent | null | undefined;

export interface Landing {
	index: number;
	position: number;
}

export interface Placed {
	kind: 'placed';
	pages: JSONContent[];
	landing: Landing | null;
}

export type Refusal = 'full' | 'closed' | 'unknown' | 'cut';

export type Placement =
	Placed | { kind: 'full'; left: number } | { kind: 'closed' } | { kind: 'unknown' };

interface Cut {
	kept: JSONContent;
	rest: JSONContent | null;
	cursor: number | null;
}

export class PageMeasure {
	private readonly box: HTMLDivElement;
	private readonly editor: Editor;

	constructor(
		host: HTMLElement,
		private readonly limit: number
	) {
		this.box = document.createElement('div');
		this.box.inert = true;
		this.box.ariaHidden = 'true';
		this.box.style.cssText = 'position:absolute;inset:0;overflow:hidden;visibility:hidden';
		host.append(this.box);
		this.editor = new Editor({
			element: this.box,
			extensions: diaryExtensions(),
			editorProps: { attributes: { class: 'diary-prose' } }
		});
	}

	close(): void {
		this.editor.destroy();
		this.box.remove();
	}

	sizeOf(content: JSONContent): number {
		return this.editor.schema.nodeFromJSON(content).content.size;
	}

	cut(content: JSONContent, cursor: number | null): Cut | null {
		const blocks = content.content ?? [];
		const taken = { ...content, content: blocks.slice(0, BLOCKS_PER_PAGE) };
		const others = blocks.slice(BLOCKS_PER_PAGE);
		this.editor.commands.setContent(taken, { emitUpdate: false });
		const size = this.editor.state.doc.content.size;
		const inside = cursor !== null && (others.length === 0 || cursor <= size);
		if (inside) {
			const { state, view } = this.editor;
			view.dispatch(
				state.tr.setSelection(TextSelection.near(state.doc.resolve(Math.min(cursor, size))))
			);
		}
		if (!overflows(this.editor, this.limit)) {
			return others.length === 0 ? { kept: content, rest: null, cursor: null } : null;
		}
		const split = splitOverflow(this.editor, this.limit);
		if (split === null) {
			return null;
		}
		const after = (): number | null =>
			cursor === null ? null : cursor - size + this.sizeOf(split.rest);
		return {
			kept: this.editor.getJSON(),
			rest: { ...split.rest, content: [...(split.rest.content ?? []), ...others] },
			cursor: inside ? split.cursor : after()
		};
	}

	place(rest: JSONContent, cursor: number | null, following: Following): Placement {
		const pages: JSONContent[] = [];
		let moving = rest;
		let position = cursor;
		let landing: Landing | null = null;
		for (let offset = 1; ; offset += 1) {
			const here = following(offset);
			if (here === undefined) {
				return offset === 1 ? { kind: 'closed' } : { kind: 'full', left: this.sizeOf(moving) };
			}
			if (here === null) {
				return { kind: 'unknown' };
			}
			const cut = this.cut(prependDoc(here, moving), position);
			if (cut === null || (cut.rest !== null && !isBlankDoc(here))) {
				return { kind: 'full', left: this.sizeOf(moving) };
			}
			pages.push(cut.kept);
			if (position !== null && cut.cursor === null) {
				landing = { index: offset - 1, position };
			}
			if (cut.rest === null) {
				return { kind: 'placed', pages, landing };
			}
			moving = cut.rest;
			position = cut.cursor;
		}
	}

	fits(content: JSONContent, following: Following): Placement {
		const cut = this.cut(content, null);
		if (cut === null) {
			return { kind: 'full', left: this.sizeOf(content) };
		}
		return cut.rest === null
			? { kind: 'placed', pages: [], landing: null }
			: this.place(cut.rest, null, following);
	}
}

interface Change {
	start: number;
	before: number;
	after: number;
}

function changeBetween(before: ProseNode, after: ProseNode): Change | null {
	const start = before.content.findDiffStart(after.content);
	const end = before.content.findDiffEnd(after.content);
	if (start === null || end === null) {
		return null;
	}
	const overlap = Math.max(0, start - Math.min(end.a, end.b));
	return { start, before: end.a + overlap, after: end.b + overlap };
}

function atWord(doc: ProseNode, start: number, position: number): number {
	const resolved = doc.resolve(position);
	const text = resolved.parent.textBetween(0, resolved.parentOffset, '', ' ');
	const next = resolved.parent.textBetween(
		resolved.parentOffset,
		resolved.parent.content.size,
		'',
		' '
	);
	if (!resolved.parent.isTextblock || next === '' || /^\s/u.test(next) || /\s$/u.test(text)) {
		return position;
	}
	const word = /\S*$/u.exec(text)?.[0].length ?? 0;
	return word <= WORD_SEARCH && position - word >= start ? position - word : position;
}

export function trimPasted(
	measure: PageMeasure,
	before: EditorState,
	after: ProseNode,
	following: Following
): Transaction | null {
	const change = changeBetween(before.doc, after);
	if (change === null || change.after <= change.start) {
		return null;
	}
	const { start, after: end } = change;
	const shortened = (position: number): ProseNode => new Transform(after).delete(position, end).doc;
	const fits = (position: number): boolean =>
		measure.fits(shortened(position).toJSON() as JSONContent, following).kind === 'placed';
	const whole = measure.fits(after.toJSON() as JSONContent, following);
	const left = whole.kind === 'full' ? whole.left : 0;
	let high = Math.min(end, Math.max(start, after.content.size - left + 2));
	let low = high;
	for (let step = 1; low > start && !fits(low); step *= 2) {
		high = low;
		low = Math.max(start, low - step);
	}
	while (high - low > 1) {
		const middle = Math.floor((low + high) / 2);
		if (fits(middle)) {
			low = middle;
		} else {
			high = middle;
		}
	}
	const position = atWord(after, start, low);
	if (position <= start) {
		return null;
	}
	const wanted = shortened(position);
	const kept = changeBetween(before.doc, wanted);
	if (kept === null || measure.fits(wanted.toJSON() as JSONContent, following).kind !== 'placed') {
		return null;
	}
	const transaction = before.tr.replace(
		kept.start,
		kept.before,
		wanted.slice(kept.start, kept.after)
	);
	return transaction.setSelection(
		TextSelection.near(
			transaction.doc.resolve(Math.min(position, transaction.doc.content.size)),
			-1
		)
	);
}
