<script lang="ts">
	import type { PasswordRuleState } from '#lib/access/password-rules.js';
	import Icon from '#lib/components/ui/Icon.svelte';

	interface Props {
		label: string;
		rules: PasswordRuleState[];
	}

	let { label: listLabel, rules }: Props = $props();
</script>

<ul aria-label={listLabel} class="m-0 flex list-none flex-col gap-1 p-0 text-base">
	{#each rules as { label, met } (label)}
		<li class={['flex items-center gap-2 leading-snug', met ? 'text-success' : 'text-soft']}>
			<Icon size={18} strokeWidth={2} class="shrink-0">
				{#if met}
					<path d="M5 12.5l4.5 4.5L19 7.5" />
				{:else}
					<circle cx="12" cy="12" r="7" />
				{/if}
			</Icon>
			<span>{label}<span class="sr-only">{met ? ': fatto' : ': manca'}</span></span>
		</li>
	{/each}
</ul>
