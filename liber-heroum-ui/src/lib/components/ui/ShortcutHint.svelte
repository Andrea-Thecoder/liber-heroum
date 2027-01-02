<script lang="ts">
	import { shortcutKeys } from '#lib/ui/shortcut.js';

	interface Props {
		class?: string;
	}

	let { class: className = '' }: Props = $props();
</script>

<p class={['m-0 text-[16px] max-[760px]:hidden', className]}>
	{#each shortcutKeys('Mod-s') as key, index (key)}
		{#if index > 0}
			+
		{/if}
		<kbd class="rounded-[4px] border border-(--stage-border) px-1.5 py-0.5 font-label text-[12px]">
			{key}
		</kbd>
	{/each}
	per salvare subito
</p>
