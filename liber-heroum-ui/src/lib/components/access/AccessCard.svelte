<script lang="ts">
	import { resolve } from '$app/paths';
	import type { Snippet } from 'svelte';
	import { CONTENT_ID } from '#lib/components/ui/skip-link.js';
	import ArrowIcon from '#lib/components/ui/ArrowIcon.svelte';
	import { backLinkClasses } from '#lib/components/ui/button.js';
	import BrandLink from '#lib/components/ui/BrandLink.svelte';
	import OrnamentRule from '#lib/components/ui/OrnamentRule.svelte';
	import BrandSeal from '#lib/components/ui/BrandSeal.svelte';

	interface Props {
		title: string;
		width?: 'md' | 'lg';
		requiredFields?: boolean;
		homeLink?: boolean;
		message?: string | null;
		tone?: 'status' | 'alert';
		info?: Snippet;
		children: Snippet;
	}

	let {
		title,
		width = 'md',
		requiredFields = false,
		homeLink = false,
		message = null,
		tone = 'alert',
		info,
		children
	}: Props = $props();
</script>

<svelte:head>
	<title>{title} - Liber Heroum</title>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<div class="flex min-h-dvh flex-col font-body text-[20px] leading-[1.55] text-ink surface-hero">
	<header
		class="mx-auto flex w-full max-w-[1200px] items-center justify-between gap-x-4 py-[22px] pr-[max(clamp(16px,4vw,48px),env(safe-area-inset-right))] pl-[max(clamp(16px,4vw,48px),env(safe-area-inset-left))]"
	>
		<BrandLink />
	</header>

	<main
		id={CONTENT_ID}
		tabindex="-1"
		class={[
			'mx-auto flex w-full flex-1 flex-col pr-[max(clamp(16px,4vw,48px),env(safe-area-inset-right))] pb-[max(48px,env(safe-area-inset-bottom))] pl-[max(clamp(16px,4vw,48px),env(safe-area-inset-left))] focus:outline-none',
			width === 'lg' ? 'max-w-[760px]' : 'max-w-[560px]'
		]}
	>
		{#if homeLink}
			<a href={resolve('/')} class={[backLinkClasses, 'mb-3 self-start']}>
				<ArrowIcon direction="left" size={18} />
				Torna alla home
			</a>
		{/if}
		<div
			class="min-w-0 rounded-[6px] border border-(color:--card-border) px-[clamp(20px,6vw,40px)] pt-9 pb-10 shadow-(--card-shadow) outline-1 -outline-offset-8 outline-(color:--card-outline) surface-card"
		>
			<div
				aria-hidden="true"
				class="mx-auto flex size-[72px] items-center justify-center rounded-full shadow-(--seal-shadow) surface-seal"
			>
				<BrandSeal variant="drawing" />
			</div>

			<h1
				class="mx-0 mt-6 mb-0 text-center font-display text-[31px] leading-[1.08] font-bold text-h3"
			>
				{title}
			</h1>
			{#if requiredFields}
				<p class="mx-0 mt-3 mb-0 text-center text-base text-soft">
					<span class="text-danger">*</span> Campi obbligatori
				</p>
			{/if}

			<OrnamentRule class="my-6" />

			{#if message !== null}
				<div
					role={tone}
					class={[
						'mb-5 rounded-[4px] border border-l-4 bg-(--page) px-4 py-3 text-[18px] leading-snug text-page-ink',
						tone === 'alert' ? 'border-(color:--danger)' : 'border-(color:--orn)'
					]}
				>
					{message}
				</div>
			{/if}

			{@render children()}

			{#if info !== undefined}
				<div class="mt-6 border-t border-(color:--rule) pt-5 text-center text-base text-soft">
					{@render info()}
				</div>
			{/if}
		</div>
	</main>
</div>
