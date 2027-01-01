<script lang="ts">
	import Button from './Button.svelte';
	import Dialog from './Dialog.svelte';
	import DialogHeader from './DialogHeader.svelte';

	interface Props {
		open: boolean;
		title?: string;
		subtitle: string;
		leaveLabel?: string;
		onstay: () => void;
		onleave: () => void;
	}

	let {
		open,
		title = 'Modifiche non salvate',
		subtitle,
		leaveLabel = 'Esci senza salvare',
		onstay,
		onleave
	}: Props = $props();

	const titleId = $props.id();
</script>

<Dialog {open} labelledby={titleId} onclose={onstay}>
	<div class="p-5 min-[560px]:p-8 min-[560px]:pb-7">
		<DialogHeader {titleId} {title} {subtitle} onclose={onstay} />
		<div class="mt-7 flex flex-wrap justify-end gap-3">
			<Button variant="outline" size="form" onclick={onstay}>Resta qui</Button>
			<Button variant="danger" size="form" onclick={onleave}>{leaveLabel}</Button>
		</div>
	</div>
</Dialog>
