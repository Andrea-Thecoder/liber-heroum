<script lang="ts">
	import { access, type AccessGateway } from '#lib/access/gateway.js';
	import { EXPIRED_LINK } from '#lib/access/problems.js';
	import { Submission } from '#lib/access/submission.svelte.js';
	import Button from '#lib/components/ui/Button.svelte';
	import { formClasses } from './access.js';
	import AccessCard from './AccessCard.svelte';
	import AccessMessage from './AccessMessage.svelte';

	interface Props {
		purpose: 'verify' | 'change';
		token: string;
		gateway?: AccessGateway;
	}

	let { purpose, token, gateway = access }: Props = $props();

	const submission = new Submission();
	let confirmed = $state<string | null>(null);
	let halfway = $state(false);

	async function submit(event: SubmitEvent): Promise<void> {
		await submission.run(
			event,
			() => ({}),
			async () => {
				if (purpose === 'verify') {
					await gateway.verifyEmail(token);
					confirmed = 'Il tuo indirizzo email è stato verificato.';
				} else {
					const email = await gateway.confirmEmailChange(token);
					halfway = email === null;
					confirmed =
						email === null
							? 'Conferma ricevuta. Per completare il cambio apri anche il link che abbiamo mandato all’altro indirizzo.'
							: `Il tuo indirizzo email è stato aggiornato a ${email}.`;
				}
			}
		);
	}
</script>

{#if token === '' || submission.expired}
	<AccessMessage title="Siamo spiacenti…" text={EXPIRED_LINK} to="/" action="Torna alla home" />
{:else if confirmed !== null && purpose === 'verify'}
	<AccessMessage
		title="Indirizzo email verificato"
		text={confirmed}
		to="/accedi"
		action="Accedi"
		redirecting="Ti porto al login tra pochi secondi…"
	/>
{:else if confirmed !== null && halfway}
	<AccessMessage title="Manca una conferma" text={confirmed} to="/" action="Torna alla home" />
{:else if confirmed !== null}
	<AccessMessage
		title="Email aggiornata"
		text={confirmed}
		to="/(app)/profile"
		action="Torna al profilo"
		redirecting="Ti riporto al profilo tra pochi secondi…"
	/>
{:else}
	<AccessCard title="Verifica dell’indirizzo email" message={submission.failure}>
		<form aria-label="Conferma dell’email" onsubmit={submit} class={formClasses}>
			<p class="m-0 text-center">Conferma la validità del tuo indirizzo email.</p>
			<Button type="submit" disabled={submission.sending} class="w-full">Continua</Button>
		</form>
	</AccessCard>
{/if}
