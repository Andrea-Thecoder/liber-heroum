<script lang="ts">
	import type { JSONContent } from '@tiptap/core';
	import type { DiaryBook, PageHandle, Slot } from '#lib/book/book.svelte.js';
	import { fillText } from '#lib/limits/text.js';
	import type { Placed, Refusal } from '#lib/book/room.js';
	import type { Typography } from '#lib/book/layout.js';
	import BookPage from './BookPage.svelte';

	interface Props {
		book: DiaryBook;
		slot: Slot;
		side: 'left' | 'right';
		typography: Typography;
		hint: string;
	}

	let { book, slot, side, typography, hint }: Props = $props();

	const page = $derived(slot.page);

	function refusalText(reason: Refusal): string {
		switch (reason) {
			case 'cut':
				return 'Il testo incollato era troppo lungo: è stata inserita solo la parte che entrava.';
			case 'closed':
				return fillText('Il diario è pieno: la pagina {maxPages} non ha più spazio.');
			case 'unknown':
				return `La pagina ${String(page + 1)} non è ancora aperta: riprova tra un attimo.`;
			case 'full':
				return 'Questa pagina e la successiva sono piene: togli qualcosa per scrivere ancora.';
		}
	}
</script>

<BookPage
	{page}
	content={slot.content}
	editable={book.editable(page)}
	{side}
	{typography}
	{hint}
	following={(offset: number) => book.following(page + offset)}
	onchange={(content: JSONContent) => {
		book.update(page, content);
	}}
	onoverflow={(rest: JSONContent, cursor: number | null, placed: Placed) => {
		const writing = book.activePage === page;
		if (placed.pages.length > 1) {
			void book.spillAcross(page, placed.pages, writing ? placed.landing : null);
		} else {
			void book.spill(page, rest, writing ? cursor : null);
		}
	}}
	onrefused={(reason: Refusal) => {
		book.notice.show(refusalText(reason), true);
	}}
	onfocus={() => {
		book.activate(page);
	}}
	ontransaction={() => {
		if (book.activePage === page) {
			book.touch();
		}
	}}
	onhandle={(handle: PageHandle | null) => {
		if (handle === null) {
			const known = book.editors.get(page);
			if (known !== undefined) {
				book.unregister(page, known);
			}
		} else {
			book.register(page, handle);
		}
	}}
	onbackspace={page > 1
		? () => {
				void book.previousPage(page);
			}
		: undefined}
	takePending={() => book.takePending(page)}
	takeTyped={() => book.takeTyped()}
	onfill={(full: boolean) => {
		book.markFull(page, full);
	}}
/>
