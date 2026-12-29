<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import type { FullAutoFill } from 'svelte/elements';
	import Icon from '#lib/components/ui/Icon.svelte';

	interface Props {
		label: string;
		value?: string;
		type?: 'text' | 'email' | 'password';
		autocomplete: FullAutoFill;
		required?: boolean;
		focused?: boolean;
		hint?: Snippet;
		error?: string | undefined;
		invalid?: boolean;
	}

	let {
		label,
		value = $bindable(''),
		type = 'text',
		autocomplete,
		required = false,
		focused = false,
		hint,
		error,
		invalid = error !== undefined
	}: Props = $props();

	const id = $props.id();
	const errorId = `${id}-error`;
	const hintId = `${id}-hint`;
	const descriptions = $derived(
		[hint !== undefined && hintId, error !== undefined && errorId].filter(Boolean).join(' ')
	);

	let input = $state<HTMLInputElement | null>(null);
	let revealed = $state(false);

	onMount(() => {
		if (focused) {
			input?.focus();
		}
	});
</script>

<div class="flex min-w-0 flex-col gap-1.5">
	<label for={id} class="font-label text-[13px] font-medium tracking-[.2em] text-label uppercase">
		{label}
		{#if required}<span aria-hidden="true" class="text-danger">*</span>{/if}
	</label>
	<div class="relative flex">
		<input
			bind:this={input}
			{id}
			bind:value
			type={revealed ? 'text' : type}
			{autocomplete}
			{required}
			autocapitalize="none"
			spellcheck="false"
			aria-invalid={invalid}
			aria-describedby={descriptions || undefined}
			class={[
				'min-h-[48px] w-full rounded-[4px] border border-(color:--page-rule) bg-(--page) px-3.5 font-body text-[20px] text-page-ink focus-visible:border-(color:--page-ink) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(color:--link) aria-invalid:border-(color:--danger)',
				type === 'password' && 'pe-[52px]'
			]}
		/>
		{#if type === 'password'}
			<button
				type="button"
				aria-controls={id}
				aria-label={revealed ? 'Nascondi la password' : 'Mostra la password'}
				onclick={() => {
					revealed = !revealed;
				}}
				class="absolute inset-y-0 right-0 inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center text-page-soft hover:opacity-80 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-(color:--page-ink)"
			>
				<Icon size={22}>
					{#if revealed}
						<path d="M3 3l18 18" />
						<path d="M10.6 5.1A10.4 10.4 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1" />
						<path d="M6.5 6.6C3.7 8.4 2 12 2 12s3.5 7 10 7a10 10 0 0 0 4.2-.9" />
						<path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
					{:else}
						<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
						<circle cx="12" cy="12" r="3" />
					{/if}
				</Icon>
			</button>
		{/if}
	</div>
	{#if hint !== undefined}
		<div id={hintId}>{@render hint()}</div>
	{/if}
	{#if error !== undefined}
		<span id={errorId} aria-live="polite" class="text-[17px] leading-snug text-danger">{error}</span
		>
	{/if}
</div>
