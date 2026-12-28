<script lang="ts">
	import GhostCard from './GhostCard.svelte';
	import Icon from './Icon.svelte';

	interface Props {
		description: string;
		title?: string;
	}

	let { description, title = 'Hai raggiunto il limite' }: Props = $props();
</script>

<GhostCard {title} {description}>
	{#snippet icon()}
		<Icon size={36} strokeWidth={1.8}>
			<path d="M5 12h14" />
		</Icon>
	{/snippet}
</GhostCard>
