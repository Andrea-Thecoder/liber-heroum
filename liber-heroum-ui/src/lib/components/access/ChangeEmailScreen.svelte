<script lang="ts">
	import { checkEmail } from '#lib/access/checks.js';
	import { access, type AccessGateway } from '#lib/access/gateway.js';
	import { Submission } from '#lib/access/submission.svelte.js';
	import { formClasses } from './access.js';
	import AccessCard from './AccessCard.svelte';
	import AccessField from './AccessField.svelte';
	import AccessMessage from './AccessMessage.svelte';
	import ProfileActions from './ProfileActions.svelte';

	interface Props {
		gateway?: AccessGateway;
	}

	let { gateway = access }: Props = $props();

	const submission = new Submission();
	let email = $state('');
	let asked = $state(false);

	async function submit(event: SubmitEvent): Promise<void> {
		await submission.run(
			event,
			() => checkEmail(email),
			async () => {
				await gateway.changeEmail(email.trim());
				asked = true;
			}
		);
	}
</script>

{#if asked}
	<AccessMessage
		title="Email di conferma inviata"
		text={`Abbiamo scritto a ${email.trim()} e al tuo indirizzo attuale. Apri il link in entrambe le email per completare il cambio.`}
		to="/(app)/profile"
		action="Torna al profilo"
		redirecting="Ti riporto al profilo tra pochi secondi…"
	/>
{:else}
	<AccessCard title="Aggiorna email" requiredFields message={submission.failure}>
		<form novalidate aria-label="Cambio email" onsubmit={submit} class={formClasses}>
			<AccessField
				label="Email"
				type="email"
				autocomplete="email"
				required
				focused
				bind:value={email}
				error={submission.errors.email}
			/>
			<ProfileActions sending={submission.sending} />
		</form>
	</AccessCard>
{/if}
