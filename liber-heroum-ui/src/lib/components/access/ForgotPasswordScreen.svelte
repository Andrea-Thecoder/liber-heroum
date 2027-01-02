<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { checkIdentifier } from '#lib/access/checks.js';
	import { access, type AccessGateway } from '#lib/access/gateway.js';
	import { Submission } from '#lib/access/submission.svelte.js';
	import Button from '#lib/components/ui/Button.svelte';
	import { formClasses, linkClasses } from './access.js';
	import AccessCard from './AccessCard.svelte';
	import AccessField from './AccessField.svelte';

	interface Props {
		gateway?: AccessGateway;
	}

	let { gateway = access }: Props = $props();

	const submission = new Submission();
	let identifier = $state('');

	async function submit(event: SubmitEvent): Promise<void> {
		await submission.run(
			event,
			() => checkIdentifier(identifier),
			async () => {
				await gateway.requestPasswordReset(identifier.trim());
				await goto(resolve('/accedi?avviso=email-inviata'));
			}
		);
	}
</script>

<AccessCard title="Password dimenticata?" message={submission.failure}>
	<form novalidate aria-label="Recupero password" onsubmit={submit} class={formClasses}>
		<AccessField
			label="Email"
			type="email"
			autocomplete="username"
			focused
			bind:value={identifier}
			error={submission.errors.identifier}
		/>
		<div>
			<a href={resolve('/accedi')} class={[linkClasses, 'text-base']}>« Torna al login</a>
		</div>
		<Button type="submit" disabled={submission.sending} class="w-full">Invia</Button>
	</form>
	{#snippet info()}
		Inserisci il tuo indirizzo email per ricevere le istruzioni con cui creare una nuova password.
	{/snippet}
</AccessCard>
