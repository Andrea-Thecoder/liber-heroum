<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		text: string;
		shortcut?: string | undefined;
		class?: string;
		children: Snippet;
	}

	let { text, shortcut, class: className = '', children }: Props = $props();

	const DELAY = 300;
	const GAP = 8;

	let anchor = $state<HTMLSpanElement | null>(null);
	let open = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;

	function show(delay: number): void {
		clearTimeout(timer);
		timer = setTimeout(() => {
			open = true;
		}, delay);
	}

	function hide(): void {
		clearTimeout(timer);
		open = false;
	}

	function place(bubble: HTMLElement): void {
		bubble.showPopover();
		const target = anchor?.getBoundingClientRect();
		if (target === undefined) {
			return;
		}
		const { width, height } = bubble.getBoundingClientRect();
		const above = target.top - height - GAP;
		const left = target.left + (target.width - width) / 2;
		const furthest = document.documentElement.clientWidth - width - GAP;
		bubble.style.top = `${String(above < GAP ? target.bottom + GAP : above)}px`;
		bubble.style.left = `${String(Math.max(GAP, Math.min(left, furthest)))}px`;
	}

	$effect(() => hide);
</script>

<svelte:window
	onscrollcapture={hide}
	onkeydown={(event: KeyboardEvent) => {
		if (event.key === 'Escape') {
			hide();
		}
	}}
/>

<span
	bind:this={anchor}
	role="presentation"
	class={['inline-flex', className]}
	onpointerenter={(event) => {
		if (event.pointerType === 'mouse') {
			show(DELAY);
		}
	}}
	onpointerleave={hide}
	onpointerdown={hide}
	onmousedown={(event) => {
		if (event.target === event.currentTarget) {
			event.preventDefault();
		}
	}}
	onfocusin={(event) => {
		if (event.target instanceof HTMLElement && event.target.matches(':focus-visible')) {
			show(0);
		}
	}}
	onfocusout={hide}
>
	{@render children()}
	{#if open}
		<span
			{@attach place}
			popover="manual"
			aria-hidden="true"
			data-tooltip
			class="pointer-events-none fixed inset-auto m-0 w-max max-w-[calc(100vw-16px)] rounded-[6px] border border-(--tool-border) bg-(--tool-bg) px-3 py-1.5 text-[16px] text-tool-ink shadow-(--card-shadow)"
		>
			{text}
			{#if shortcut !== undefined}
				<kbd
					class="ml-2 rounded-[4px] border border-(--tool-border) px-1.5 py-0.5 font-label text-[12px] whitespace-nowrap"
				>
					{shortcut}
				</kbd>
			{/if}
		</span>
	{/if}
</span>
