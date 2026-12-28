<script lang="ts">
	import { resolve } from '$app/paths';
	import Button from '#lib/components/ui/Button.svelte';
	import { buttonClasses } from '#lib/components/ui/button.js';

	interface Props {
		sending: boolean;
	}

	let { sending }: Props = $props();
</script>

<div class="mt-1 flex flex-col gap-3 min-[480px]:flex-row">
	<Button type="submit" disabled={sending} class="min-[480px]:order-2 min-[480px]:flex-1">
		Continua
	</Button>
	<a
		href={resolve('/(app)/profile')}
		class={[
			buttonClasses('outline', 'md'),
			'min-h-[54px]! text-[15px]! no-underline min-[480px]:order-1 min-[480px]:flex-1'
		]}
	>
		Annulla
	</a>
</div>
