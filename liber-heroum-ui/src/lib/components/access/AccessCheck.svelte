<script lang="ts">
	interface Props {
		label: string;
		checked?: boolean;
	}

	let { label, checked = $bindable(false) }: Props = $props();
</script>

<label class="inline-flex min-h-[44px] cursor-pointer items-center gap-2.5 text-base text-soft">
	<input
		type="checkbox"
		bind:checked
		class="size-5 shrink-0 accent-(--btn-border) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(color:--link)"
	/>
	{label}
</label>
