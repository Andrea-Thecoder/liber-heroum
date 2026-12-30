<script lang="ts">
	import { checkPasswordChange } from '#lib/access/checks.js';
	import { access, type AccessGateway, type PasswordOutcome } from '#lib/access/gateway.js';
	import { DEVICES_STILL_CONNECTED } from '#lib/access/links.js';
	import { Submission } from '#lib/access/submission.svelte.js';
	import { formClasses } from './access.js';
	import AccessCard from './AccessCard.svelte';
	import AccessCheck from './AccessCheck.svelte';
	import AccessField from './AccessField.svelte';
	import AccessMessage from './AccessMessage.svelte';
	import NewPasswordFields from './NewPasswordFields.svelte';
	import ProfileActions from './ProfileActions.svelte';

	interface Props {
		gateway?: AccessGateway;
	}

	let { gateway = access }: Props = $props();

	const submission = new Submission();
	let currentPassword = $state('');
	let password = $state('');
	let passwordConfirm = $state('');
	let logoutOthers = $state(true);
	let outcome = $state<PasswordOutcome | null>(null);

	async function submit(event: SubmitEvent): Promise<void> {
		await submission.run(
			event,
			() => checkPasswordChange({ currentPassword, password }, passwordConfirm),
			async () => {
				outcome = await gateway.changePassword({ currentPassword, password, logoutOthers });
			}
		);
	}
</script>

{#if outcome === 'changed-devices-connected'}
	<AccessMessage
		title="Password aggiornata"
		text={DEVICES_STILL_CONNECTED}
		to="/(app)/profile"
		action="Torna al profilo"
	/>
{:else if outcome === 'changed'}
	<AccessMessage
		title="Password aggiornata"
		text="La tua password è stata aggiornata."
		to="/(app)/profile"
		action="Torna al profilo"
		redirecting="Ti riporto al profilo tra pochi secondi…"
	/>
{:else}
	<AccessCard title="Aggiorna password" message={submission.failure}>
		<form novalidate aria-label="Cambio password" onsubmit={submit} class={formClasses}>
			<AccessField
				label="Password attuale"
				type="password"
				autocomplete="current-password"
				focused
				bind:value={currentPassword}
				error={submission.errors.currentPassword}
			/>
			<NewPasswordFields bind:password bind:passwordConfirm errors={submission.errors} />
			<AccessCheck label="Scollegati da tutti gli altri dispositivi" bind:checked={logoutOthers} />
			<ProfileActions sending={submission.sending} />
		</form>
	</AccessCard>
{/if}
