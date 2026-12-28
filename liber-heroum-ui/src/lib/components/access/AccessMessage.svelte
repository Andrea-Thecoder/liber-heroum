<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { buttonClasses } from '#lib/components/ui/button.js';
	import AccessCard from './AccessCard.svelte';

	interface Props {
		title: string;
		text: string;
		to: '/' | '/accedi' | '/password-dimenticata' | '/(app)/profile';
		action: string;
		redirecting?: string;
		redirectMs?: number;
	}

	let { title, text, to, action, redirecting, redirectMs = 4000 }: Props = $props();

	$effect(() => {
		if (redirecting === undefined) {
			return;
		}
		const timer = setTimeout(() => {
			void goto(resolve(to));
		}, redirectMs);
		return () => {
			clearTimeout(timer);
		};
	});
</script>

<AccessCard {title}>
	<div class="flex flex-col gap-5">
		<p role="status" class="m-0 text-center text-[20px] [overflow-wrap:anywhere] text-ink">
			{text}
		</p>
		{#if redirecting !== undefined}
			<p aria-live="polite" class="m-0 text-center text-base text-soft">{redirecting}</p>
		{/if}
		<a href={resolve(to)} class={[buttonClasses('solid', 'md'), 'w-full no-underline']}>
			{action}
		</a>
	</div>
</AccessCard>
