<script lang="ts">
	import { access, type AccessGateway } from '#lib/access/gateway.js';
	import { EXPIRED_LINK } from '#lib/access/problems.js';
	import { Submission } from '#lib/access/submission.svelte.js';
	import Button from '#lib/components/ui/Button.svelte';
	import { formClasses } from './access.js';
	import AccessCard from './AccessCard.svelte';
	import AccessMessage from './AccessMessage.svelte';

	interface Props {
		token: string;
		gateway?: AccessGateway;
	}

	let { token, gateway = access }: Props = $props();

	const submission = new Submission();
	let confirmed = $state(false);

	async function submit(event: SubmitEvent): Promise<void> {
		await submission.run(
			event,
			() => ({}),
			async () => {
				await gateway.verifyEmail(token);
				confirmed = true;
			}
		);
	}
</script>

{#if token === '' || submission.expired}
	<AccessMessage title="Siamo spiacenti…" text={EXPIRED_LINK} to="/" action="Torna alla home" />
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
		<form aria-label="Conferma dell’email" onsubmit={submit} class={formClasses}>
			<p class="m-0 text-center">Conferma la validità del tuo indirizzo email.</p>
			<Button type="submit" disabled={submission.sending} class="w-full">Continua</Button>
		</form>
	</AccessCard>
{/if}
