import { Extension, type JSONContent } from '@tiptap/core';
import type { Node as ProseNode } from '@tiptap/pm/model';
import { Plugin, type Transaction } from '@tiptap/pm/state';
import { siteLimits } from '#lib/limits/limits.svelte.js';
import { keywordsIn } from './keyword.js';
import { hasText } from './pages.js';

export const CONTINUES = 'continues';
export const CONTINUED = 'continued';

const LEFT_NEEDS_SPACE = /[\p{L}\p{N}.,;:!?)»”"]$/u;
const RIGHT_NEEDS_SPACE = /^[\p{L}\p{N}]/u;

function hidden(): { default: null; rendered: false; parseHTML: () => null } {
	return { default: null, rendered: false, parseHTML: () => null };
}

export const Continuation = Extension.create({
	name: 'continuation',

	addGlobalAttributes() {
		return [{ types: ['paragraph'], attributes: { [CONTINUES]: hidden(), [CONTINUED]: hidden() } }];
	},

	addProseMirrorPlugins() {
		return [
			new Plugin({
				appendTransaction: (transactions, _before, state) => {
					if (!transactions.some((transaction) => transaction.docChanged)) {
						return null;
					}
					const transaction = state.tr;
					clearMisplaced(transaction);
					return transaction.docChanged ? transaction : null;
				}
			})
		];
	}
});

function clearMisplaced(transaction: Transaction): void {
	const { doc } = transaction;
	doc.descendants((node, position, parent, index) => {
		if (node.type.name !== 'paragraph') {
			return !node.isTextblock;
		}
		const usable = parent === doc && node.content.size > 0;
		if (node.attrs[CONTINUED] !== null && !(usable && index === 0)) {
			transaction.setNodeAttribute(position, CONTINUED, null);
		}
		if (node.attrs[CONTINUES] !== null && !(usable && index === doc.childCount - 1)) {
			transaction.setNodeAttribute(position, CONTINUES, null);
		}
		return false;
	});
}

export function newLink(): string {
	return Array.from(crypto.getRandomValues(new Uint8Array(4)), (byte) =>
		byte.toString(16).padStart(2, '0')
	).join('');
}

function needsSpace(left: string, right: string): boolean {
	return LEFT_NEEDS_SPACE.test(left) && RIGHT_NEEDS_SPACE.test(right);
}

export function isCleanCut(doc: ProseNode, position: number): boolean {
	const resolved = doc.resolve(position);
	const { parent, parentOffset } = resolved;
	return (
		resolved.depth === 1 &&
		parent.type.name === 'paragraph' &&
		!needsSpace(
			parent.textBetween(0, parentOffset, '', '\n'),
			parent.textBetween(parentOffset, parent.content.size, '', '\n')
		)
	);
}

function signOf(node: JSONContent | undefined, name: string): string | null {
	const value: unknown = node?.attrs?.[name];
	return typeof value === 'string' ? value : null;
}

function withSign(node: JSONContent, name: string, value: string | null): JSONContent {
	if (value === signOf(node, name)) {
		return node;
	}
	return withoutEmptySigns({ ...node, attrs: { ...node.attrs, [name]: value } });
}

export function withoutEmptySigns(node: JSONContent): JSONContent {
	const { attrs, content, ...rest } = node;
	const kept = Object.entries(attrs ?? {}).filter(
		([name, value]) => value !== null || (name !== CONTINUES && name !== CONTINUED)
	);
	return {
		...rest,
		...(kept.length === 0 ? {} : { attrs: Object.fromEntries(kept) }),
		...(content === undefined ? {} : { content: content.map(withoutEmptySigns) })
	};
}

function linked(left: JSONContent | undefined, right: JSONContent | undefined): boolean {
	const link = signOf(left, CONTINUES);
	return link !== null && link === signOf(right, CONTINUED);
}

function textOf(node: JSONContent): string {
	return node.type === 'hardBreak'
		? '\n'
		: (node.text ?? '') + (node.content ?? []).map(textOf).join('');
}

function joined(left: JSONContent, right: JSONContent): JSONContent | null {
	const alignment = (node: JSONContent): unknown => node.attrs?.['textAlign'] ?? null;
	if (!linked(left, right) || alignment(left) !== alignment(right)) {
		return null;
	}
	const space = needsSpace(textOf(left), textOf(right)) ? [{ type: 'text', text: ' ' }] : [];
	const whole = withSign(
		{ ...left, content: [...(left.content ?? []), ...space, ...(right.content ?? [])] },
		CONTINUES,
		signOf(right, CONTINUES)
	);
	return keywordsIn(whole).some(
		(keyword) => keyword.length > siteLimits.value.diary.maxKeywordLength
	)
		? null
		: whole;
}

export function joinBlocks(before: JSONContent[], after: JSONContent[]): JSONContent[] {
	const left = before.at(-1);
	const right = after[0];
	if (left === undefined || right === undefined) {
		return [...before, ...after];
	}
	const whole = joined(left, right);
	return [
		...before.slice(0, -1),
		...(whole === null
			? [withSign(left, CONTINUES, null), withSign(right, CONTINUED, null)]
			: [whole]),
		...after.slice(1)
	];
}

export function skipBlank(blank: JSONContent[], after: JSONContent[]): JSONContent[] {
	const [right, ...others] = after;
	if (right === undefined) {
		return after;
	}
	const only = blank.length === 1 ? blank[0] : undefined;
	const link = linked(only, right) ? signOf(only, CONTINUED) : null;
	return [withSign(right, CONTINUED, link), ...others];
}

export function replaceBlank(before: JSONContent[], blank: JSONContent | undefined): JSONContent[] {
	const left = before.at(-1);
	if (left === undefined || hasText(blank)) {
		return before;
	}
	const link = linked(left, blank) ? signOf(blank, CONTINUES) : null;
	return [...before.slice(0, -1), withSign(left, CONTINUES, link)];
}
