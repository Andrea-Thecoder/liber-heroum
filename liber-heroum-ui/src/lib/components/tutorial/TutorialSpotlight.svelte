<script lang="ts">
	import type { Box } from '#lib/tutorial/placement.js';

	interface Props {
		box: Box | null;
	}

	let { box }: Props = $props();

	const PADDING = 8;
</script>

{#if box !== null}
	<div
		aria-hidden="true"
		class="pointer-events-none fixed z-[45] rounded-[10px] border-2 border-orn spotlight print:hidden"
		style:left={`${String(box.left - PADDING)}px`}
		style:top={`${String(box.top - PADDING)}px`}
		style:width={`${String(box.width + PADDING * 2)}px`}
		style:height={`${String(box.height + PADDING * 2)}px`}
	></div>
{:else}
	<div
		aria-hidden="true"
		class="pointer-events-none fixed inset-0 z-[45] bg-(--overlay) print:hidden"
	></div>
{/if}
