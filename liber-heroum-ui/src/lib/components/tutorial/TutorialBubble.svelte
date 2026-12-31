<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import { fade } from 'svelte/transition';
	import { prefersReducedMotion } from 'svelte/motion';
	import Icon from '#lib/components/ui/Icon.svelte';
	import IconButton from '#lib/components/ui/IconButton.svelte';
	import StepIndicator from '#lib/components/ui/StepIndicator.svelte';
	import { isUsable } from '#lib/tutorial/lock.js';
	import type { Placement } from '#lib/tutorial/placement.js';

	interface Props {
		title: string;
		text: string;
		note?: string | undefined;
		placement: Placement;
		step?: { position: number; total: number } | undefined;
		takeFocus?: boolean;
		width?: number;
		height?: number;
		element?: HTMLElement | null;
		onclose: () => void;
		actions: Snippet;
	}

	let {
		title,
		text,
		note,
		placement,
		step,
		takeFocus = true,
		width = $bindable(0),
		height = $bindable(0),
		element = $bindable(null),
		onclose,
		actions
	}: Props = $props();

	const id = $props.id();

	onMount(() => {
		if (takeFocus && !isUsable(document.activeElement)) {
			element?.focus({ preventScroll: true });
		}
	});
</script>

<div
	bind:this={element}
	bind:offsetWidth={width}
	bind:offsetHeight={height}
	in:fade={{ duration: prefersReducedMotion.current ? 0 : 180 }}
	role="dialog"
	data-tour-open
	data-notice
	aria-modal="false"
	aria-labelledby={`${id}-title`}
	aria-describedby={`${id}-text`}
	tabindex="-1"
	style:left={placement.at === 'point' ? `${String(placement.left)}px` : undefined}
	style:top={placement.at === 'point' ? `${String(placement.top)}px` : undefined}
	class={[
		'fixed z-[46] flex max-h-[calc(100dvh-32px)] w-[min(400px,calc(100vw-32px))] flex-col overflow-y-auto rounded-[8px] border border-(color:--card-border) p-5 text-ink shadow-(--modal-shadow) outline-1 -outline-offset-8 outline-(color:--card-outline) surface-card print:hidden',
		placement.at !== 'point' &&
			(placement.side === 'left'
				? 'left-[max(16px,env(safe-area-inset-left))]'
				: 'right-[max(16px,env(safe-area-inset-right))] max-[559px]:w-[calc(100vw-32px)]'),
		placement.at === 'top' && 'top-[max(16px,env(safe-area-inset-top))]',
		placement.at === 'bottom' && 'bottom-[max(16px,env(safe-area-inset-bottom))]'
	]}
>
	{#if step !== undefined}
		<StepIndicator step={step.position} total={step.total} class="mb-3" />
	{/if}
	<div class="flex items-start justify-between gap-3">
		<h2
			id={`${id}-title`}
			class="m-0 pt-1.5 font-display text-[28px] leading-[1.08] font-bold text-ink"
		>
			{title}
		</h2>
		<IconButton label="Esci dal tutorial" onclick={onclose} class="flex-none rounded-full">
			<Icon size={18} strokeWidth={2}>
				<path d="M6 6l12 12M18 6L6 18" />
			</Icon>
		</IconButton>
	</div>
	<div id={`${id}-text`}>
		<p class="mx-0 mt-2 mb-0 text-[18px] text-soft">{text}</p>
		{#if note !== undefined}
			<p class="mx-0 mt-2 mb-0 text-base text-label italic">{note}</p>
		{/if}
	</div>
	<div class="mt-4 flex flex-wrap items-center justify-end gap-3">
		{@render actions()}
	</div>
</div>
