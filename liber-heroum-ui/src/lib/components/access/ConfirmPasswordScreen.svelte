<script lang="ts">
	import { goto } from '$app/navigation';
	import { checkCurrentPassword } from '#lib/access/checks.js';
	import { access, type AccessGateway } from '#lib/access/gateway.js';
	import { Submission } from '#lib/access/submission.svelte.js';
	import { formClasses } from './access.js';
	import AccessCard from './AccessCard.svelte';
	import AccessField from './AccessField.svelte';
	import ProfileActions from './ProfileActions.svelte';

	interface Props {
		destination: string;
		gateway?: AccessGateway;
	}

	let { destination, gateway = access }: Props = $props();

	const submission = new Submission();
	let password = $state('');

	async function submit(event: SubmitEvent): Promise<void> {
		await submission.run(
			event,
			() => checkCurrentPassword(password),
			async () => {
				await gateway.confirmPassword(password);
				// eslint-disable-next-line svelte/no-navigation-without-resolve -- il percorso è già passato da returnPath
				await goto(destination, { replace: true });
			}
		);
	}
</script>

<AccessCard title="Conferma la password" message={submission.failure}>
	<form novalidate aria-label="Conferma della password" onsubmit={submit} class={formClasses}>
		<p class="m-0 text-center">Per continuare inserisci di nuovo la tua password.</p>
		<AccessField
			label="Password"
			type="password"
			autocomplete="current-password"
			focused
			bind:value={password}
			error={submission.errors.currentPassword}
		/>
		<ProfileActions sending={submission.sending} />
	</form>
</AccessCard>
