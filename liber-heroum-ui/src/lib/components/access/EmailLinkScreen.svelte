<script lang="ts">
	import { onMount } from 'svelte';
	import { access, type AccessGateway } from '#lib/access/gateway.js';
	import { SPENT_EMAIL_LINK } from '#lib/access/problems.js';
	import { Submission } from '#lib/access/submission.svelte.js';
	import Button from '#lib/components/ui/Button.svelte';
	import AccessCard from './AccessCard.svelte';
	import AccessMessage from './AccessMessage.svelte';

	interface Props {
		token: string;
		gateway?: AccessGateway;
	}

	let { token, gateway = access }: Props = $props();

	const submission = new Submission();
	let confirmed = $state(false);

	async function confirm(): Promise<void> {
		await submission.send(async () => {
			await gateway.verifyEmail(token);
			confirmed = true;
		});
	}

	onMount(() => {
		if (token !== '') {
			void confirm();
		}
	});
</script>

{#if token === '' || submission.expired}
	<AccessMessage title="Link non valido" text={SPENT_EMAIL_LINK} to="/accedi" action="Accedi" />
{:else if confirmed}
	<AccessMessage
		title="Indirizzo email verificato"
		text="Il tuo indirizzo email è stato verificato."
		to="/accedi"
		action="Accedi"
		redirecting="Ti porto al login tra pochi secondi…"
	/>
{:else}
	<AccessCard title="Verifica dell’indirizzo email" message={submission.failure}>
		{#if submission.failure === null}
			<p role="status" class="m-0 text-center">Sto confermando il tuo indirizzo email…</p>
		{:else}
			<Button onclick={confirm} class="w-full">Riprova</Button>
		{/if}
	</AccessCard>
{/if}
