import { Mark, mergeAttributes, type Editor, type JSONContent } from '@tiptap/core';
import type { Node as ProseNode } from '@tiptap/pm/model';
import { Plugin, type EditorState } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { siteLimits } from '#lib/limits/limits.svelte.js';
import { fillText } from '#lib/limits/text.js';

export const KEYWORD = 'keyword';

export const NO_SELECTION_MESSAGE = 'Seleziona prima il testo da segnare come parola chiave.';

interface Range {
	from: number;
	to: number;
}

function keywordRanges(doc: ProseNode): Range[] {
	const ranges: Range[] = [];
	doc.descendants((block, position) => {
		if (!block.isTextblock) {
			return true;
		}
		let current: Range | null = null;
		block.forEach((child, offset) => {
			if (!child.isText || !child.marks.some((mark) => mark.type.name === KEYWORD)) {
				current = null;
				return;
			}
			const from = position + 1 + offset;
			current ??= addRange(ranges, from);
			current.to = from + child.nodeSize;
		});
		return false;
	});
	return ranges;
}

function addRange(ranges: Range[], from: number): Range {
	const range = { from, to: from };
	ranges.push(range);
	return range;
}

export function keywordStartAround(doc: ProseNode, position: number): number | null {
	return keywordRanges(doc).find(({ from, to }) => from < position && position < to)?.from ?? null;
}

function rangesOverLimit(doc: ProseNode): Range[] {
	const { maxKeywordsPerPage, maxKeywordLength } = siteLimits.value.diary;
	return keywordRanges(doc).flatMap(({ from, to }, index) => {
		const kept = index < maxKeywordsPerPage ? from + maxKeywordLength : from;
		return kept < to ? [{ from: kept, to }] : [];
	});
}

function selectedKeywords(state: EditorState): DecorationSet | null {
	const { from, to, empty } = state.selection;
	if (empty) {
		return null;
	}
	return DecorationSet.create(
		state.doc,
		keywordRanges(state.doc)
			.filter((range) => range.from < to && from < range.to)
			.map((range) => Decoration.inline(range.from, range.to, { 'data-keyword-selected': '' }))
	);
}

export const KeywordMark = Mark.create({
	name: KEYWORD,
	priority: 1000,
	inclusive: false,

	parseHTML() {
		return [{ tag: 'mark[data-keyword]' }];
	},

	renderHTML({ HTMLAttributes }) {
		return ['mark', mergeAttributes(HTMLAttributes, { 'data-keyword': '' }), 0];
	},

	addProseMirrorPlugins() {
		const type = this.type;
		return [
			new Plugin({
				props: { decorations: selectedKeywords },
				appendTransaction: (transactions, _before, state) => {
					if (!transactions.some((transaction) => transaction.docChanged)) {
						return null;
					}
					const excess = rangesOverLimit(state.doc);
					if (excess.length === 0) {
						return null;
					}
					const transaction = state.tr;
					for (const { from, to } of excess) {
						transaction.removeMark(from, to, type);
					}
					return transaction;
				}
			})
		];
	}
});

function problemWith(doc: ProseNode): string | null {
	const { maxKeywordsPerPage, maxKeywordLength } = siteLimits.value.diary;
	const ranges = keywordRanges(doc);
	if (ranges.some(({ from, to }) => to - from > maxKeywordLength)) {
		return fillText('Una parola chiave può avere al massimo {maxKeywordLength} caratteri.');
	}
	return ranges.length > maxKeywordsPerPage
		? fillText('Una pagina può avere al massimo {maxKeywordsPerPage} parole chiave.')
		: null;
}

export function toggleKeyword(editor: Editor): string | null {
	const { state } = editor;
	const { from, to } = state.selection;
	if (editor.isActive(KEYWORD)) {
		editor.chain().focus().unsetMark(KEYWORD, { extendEmptyMarkRange: true }).run();
		return null;
	}
	if (state.doc.textBetween(from, to, ' ').trim() === '') {
		return NO_SELECTION_MESSAGE;
	}
	const type = state.schema.marks[KEYWORD];
	if (type === undefined) {
		return null;
	}
	const problem = problemWith(state.tr.addMark(from, to, type.create()).doc);
	if (problem === null) {
		editor.chain().focus().setMark(KEYWORD).run();
	}
	return problem;
}

function isKeyword(node: JSONContent): boolean {
	return node.type === 'text' && (node.marks ?? []).some((mark) => mark.type === KEYWORD);
}

function withoutKeyword(node: JSONContent): JSONContent {
	const { marks = [], ...rest } = node;
	const others = marks.filter((mark) => mark.type !== KEYWORD);
	return others.length === 0 ? rest : { ...rest, marks: others };
}

export function limitKeywords(doc: JSONContent): JSONContent {
	let count = 0;
	const visit = (node: JSONContent): JSONContent => {
		if (node.content === undefined) {
			return node;
		}
		let inside = false;
		const content = node.content.map((child) => {
			const marked = isKeyword(child);
			if (marked && !inside) {
				count += 1;
			}
			inside = marked;
			return marked && count > siteLimits.value.diary.maxKeywordsPerPage
				? withoutKeyword(child)
				: visit(child);
		});
		return { ...node, content };
	};
	return visit(doc);
}

export function keywordsIn(node: JSONContent | undefined): string[] {
	const found: string[] = [];
	let inside = false;
	for (const child of node?.content ?? []) {
		if (!isKeyword(child)) {
			found.push(...keywordsIn(child));
			inside = false;
			continue;
		}
		const before = inside ? (found.pop() ?? '') : '';
		found.push(before + (child.text ?? ''));
		inside = true;
	}
	return found;
}

export function sameKeywords(a: JSONContent | undefined, b: JSONContent | undefined): boolean {
	return JSON.stringify(keywordsIn(a)) === JSON.stringify(keywordsIn(b));
}
