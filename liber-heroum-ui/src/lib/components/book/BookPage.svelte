<script lang="ts">
	import { Editor, type JSONContent } from '@tiptap/core';
	import type { EditorState } from '@tiptap/pm/state';
	import { untrack } from 'svelte';
	import { withoutEmptySigns } from '#lib/book/continuation.js';
	import { diaryExtensions } from '#lib/book/extensions.js';
	import {
		BODY_HEIGHT,
		PAGE_HEIGHT,
		PAGE_SIDE,
		PAGE_TOP,
		PAGE_WIDTH,
		type Typography
	} from '#lib/book/layout.js';
	import type { PageHandle } from '#lib/book/book.svelte.js';
	import {
		excessOf,
		isBlankDoc,
		isFull,
		overflows,
		prependToEditor,
		splitOverflow
	} from '#lib/book/pagination.js';

	import {
		PageMeasure,
		trimPasted,
		type Following,
		type Placed,
		type Placement,
		type Refusal
	} from '#lib/book/room.js';

	interface Props {
		page: number;
		content: JSONContent;
		editable: boolean;
		side: 'left' | 'right';
		typography: Typography;
		hint?: string;
		following?: Following | undefined;
		class?: string;
		onchange?: ((content: JSONContent) => void) | undefined;
		onoverflow?: ((rest: JSONContent, cursor: number | null, placed: Placed) => void) | undefined;
		onrefused?: ((reason: Refusal) => void) | undefined;
		onfocus?: (() => void) | undefined;
		ontransaction?: (() => void) | undefined;
		onhandle?: ((handle: PageHandle | null) => void) | undefined;
		onbackspace?: (() => void) | undefined;
		onfill?: ((full: boolean) => void) | undefined;
		takePending?: (() => { cursor: number | null } | null) | undefined;
		takeTyped?: (() => string[]) | undefined;
	}

	let {
		page,
		content,
		editable,
		side,
		typography,
		hint = '',
		following,
		class: className = '',
		onchange,
		onoverflow,
		onrefused,
		onfocus,
		ontransaction,
		onhandle,
		onbackspace,
		onfill,
		takePending,
		takeTyped
	}: Props = $props();

	let element = $state<HTMLDivElement | null>(null);
	let editor = $state.raw<Editor | null>(null);
	let accepted: EditorState | null = null;
	let splitting = false;
	let receiving = false;
	let excess = 0;
	let stopped: Refusal | null = null;
	let blank = $state(untrack(() => isBlankDoc(content)));

	function replay(current: Editor, pieces: string[]): void {
		for (const piece of pieces) {
			if (piece === '\n') {
				current.commands.splitBlock();
			} else {
				current.commands.insertContent(piece);
			}
		}
	}

	function refuse(current: Editor, before: EditorState, reason: Refusal): boolean {
		const after = current.state;
		current.view.updateState(before);
		if (excessOf(current, BODY_HEIGHT) >= excess) {
			current.view.updateState(after);
			return true;
		}
		stopped = reason;
		onrefused?.(reason);
		ontransaction?.();
		return false;
	}

	function keepsStopped(current: Editor, before: EditorState | null, pasted: boolean): boolean {
		if (stopped === null || before === null) {
			return false;
		}
		const opened = stopped === 'unknown' && following?.(1) !== null;
		if (pasted || opened || current.state.doc.content.size <= before.doc.content.size) {
			stopped = null;
			return false;
		}
		current.view.updateState(before);
		onrefused?.(stopped);
		ontransaction?.();
		return true;
	}

	function check(current: Editor, before: EditorState | null, pasted: boolean): boolean {
		if (!overflows(current, BODY_HEIGHT)) {
			return true;
		}
		const host = element?.parentElement ?? null;
		if (host === null || following === undefined) {
			return true;
		}
		const whole = current.state;
		excess = excessOf(current, BODY_HEIGHT);
		const measure = new PageMeasure(host, BODY_HEIGHT);
		try {
			splitting = true;
			const split = splitOverflow(current, BODY_HEIGHT);
			splitting = false;
			const placement: Placement =
				split === null
					? { kind: 'full', left: 0 }
					: measure.place(split.rest, split.cursor, following);
			if (split !== null && placement.kind === 'placed') {
				onoverflow?.(split.rest, split.cursor, placement);
				return true;
			}
			current.view.updateState(whole);
			if (before === null) {
				return true;
			}
			const shorter =
				pasted && placement.kind !== 'unknown'
					? trimPasted(measure, before, whole.doc, following)
					: null;
			if (shorter !== null) {
				current.view.updateState(before);
				current.view.dispatch(shorter);
				onrefused?.('cut');
				return false;
			}
			return refuse(current, before, placement.kind === 'placed' ? 'full' : placement.kind);
		} finally {
			splitting = false;
			measure.close();
		}
	}

	function report(current: Editor): void {
		onfill?.(
			isFull(
				current,
				BODY_HEIGHT,
				untrack(() => typography.lineHeight)
			)
		);
	}

	function changed(current: Editor, pasted = false): void {
		if (splitting) {
			return;
		}
		const before = receiving ? null : accepted;
		if (keepsStopped(current, before, pasted) || !check(current, before, pasted)) {
			return;
		}
		publish(current);
	}

	function publish(current: Editor): void {
		accepted = current.state;
		report(current);
		const json = withoutEmptySigns(current.getJSON());
		blank = isBlankDoc(json);
		onchange?.(json);
	}

	$effect(() => {
		if (element === null) {
			return;
		}
		const created = new Editor({
			element,
			extensions: diaryExtensions(),
			content: untrack(() => content),
			editable: untrack(() => editable),
			editorProps: {
				attributes: { class: 'diary-prose', 'aria-label': `Pagina ${String(untrack(() => page))}` },
				handleKeyDown: (view, event) => {
					const { selection } = view.state;
					const handler = untrack(() => onbackspace);
					if (
						handler === undefined ||
						event.key !== 'Backspace' ||
						event.ctrlKey ||
						event.metaKey ||
						event.altKey ||
						event.shiftKey ||
						!selection.empty ||
						selection.$from.pos !== 1 ||
						selection.$from.parent.type.name !== 'paragraph'
					) {
						return false;
					}
					handler();
					return true;
				}
			},
			onUpdate: ({ editor: current, transaction }) => {
				const source: unknown = transaction.getMeta('uiEvent');
				changed(current, source === 'paste' || source === 'drop');
			},
			onFocus: () => {
				stopped = null;
				onfocus?.();
			},
			onTransaction: ({ editor: current, transaction }) => {
				if (!transaction.docChanged) {
					if (accepted !== null && !current.state.selection.eq(accepted.selection)) {
						stopped = null;
					}
					accepted = current.state;
				}
				ontransaction?.();
			}
		});
		editor = created;
		accepted = created.state;
		const handle: PageHandle = {
			editor: created,
			prepend: (rest, cursor) => {
				receiving = true;
				try {
					prependToEditor(created, rest, cursor);
				} finally {
					receiving = false;
				}
			},
			focus: () => {
				created.commands.focus();
			},
			focusEnd: () => {
				created.commands.focus('end');
			},
			insert: (pieces) => {
				replay(created, pieces);
				changed(created);
			}
		};
		untrack(() => onhandle?.(handle));
		const measure = requestAnimationFrame(() => {
			report(created);
		});
		const request = untrack(() => takePending?.() ?? null);
		const cursor = request?.cursor ?? null;
		void document.fonts.ready.then(() => {
			if (editor === created) {
				if (request !== null && cursor === null) {
					const opened = created.state.doc;
					check(created, null, false);
					if (!created.state.doc.eq(opened)) {
						publish(created);
					}
				}
				report(created);
			}
		});
		let frame = 0;
		if (cursor !== null) {
			frame = requestAnimationFrame(() => {
				created.view.focus();
				created
					.chain()
					.setTextSelection(Math.min(Math.max(cursor, 1), created.state.doc.content.size - 1))
					.scrollIntoView()
					.run();
				replay(created, takeTyped?.() ?? []);
				changed(created);
			});
		}
		return () => {
			cancelAnimationFrame(frame);
			cancelAnimationFrame(measure);
			untrack(() => onhandle?.(null));
			created.destroy();
			editor = null;
		};
	});

	$effect(() => {
		if (editor !== null && editor.isEditable !== editable) {
			editor.setEditable(editable, false);
		}
	});
</script>

<div
	class={[
		'relative overflow-hidden bg-(--page) text-page-ink focus-within:shadow-[inset_0_0_40px_-12px_var(--sel)]',
		className
	]}
	style:width={`${String(PAGE_WIDTH)}px`}
	style:height={`${String(PAGE_HEIGHT)}px`}
>
	<div aria-hidden="true" class="paper-aged pointer-events-none absolute inset-0"></div>
	<div aria-hidden="true" class="paper-grain pointer-events-none absolute inset-0"></div>
	<div
		aria-hidden="true"
		class={[
			'paper-frame pointer-events-none absolute inset-y-4',
			side === 'left' ? 'right-5 left-4' : 'right-4 left-5'
		]}
	></div>
	<div
		aria-hidden="true"
		class={[
			'pointer-events-none absolute inset-y-0 w-16',
			side === 'left' ? 'paper-gutter-left right-0' : 'paper-gutter-right left-0'
		]}
	></div>
	<div
		aria-hidden="true"
		class={[
			'pointer-events-none absolute inset-0',
			side === 'left' ? 'paper-edge-left' : 'paper-edge-right'
		]}
	></div>
	<div
		class="absolute"
		style:top={`${String(PAGE_TOP)}px`}
		style:left={`${String(PAGE_SIDE)}px`}
		style:right={`${String(PAGE_SIDE)}px`}
		style:height={`${String(BODY_HEIGHT)}px`}
		style:--lh={`${String(typography.lineHeight)}px`}
		style:--diary-font={`'${typography.font}'`}
		style:--diary-size={`${String(typography.size)}px`}
	>
		<div
			bind:this={element}
			data-tour="page-text"
			class="absolute -inset-x-2 inset-y-0 overflow-hidden px-2"
		></div>
		{#if hint !== '' && blank}
			<p
				class="pointer-events-none absolute inset-x-0 top-0 m-0 font-body text-[19px] leading-(--lh) text-page-soft italic"
			>
				{hint}
			</p>
		{/if}
	</div>
	<span
		aria-hidden="true"
		class="absolute inset-x-0 bottom-6 flex items-center justify-center gap-3 font-label text-[13px] tracking-[.14em] text-page-soft"
	>
		<span class="h-px w-8 bg-linear-to-r from-transparent to-(--orn) opacity-60"></span>
		{page}
		<span class="h-px w-8 bg-linear-to-l from-transparent to-(--orn) opacity-60"></span>
	</span>
</div>
