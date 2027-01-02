<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { checkNewPassword } from '#lib/access/checks.js';
	import { access, type AccessGateway } from '#lib/access/gateway.js';
	import { EXPIRED_LINK } from '#lib/access/problems.js';
	import { Submission } from '#lib/access/submission.svelte.js';
	import Button from '#lib/components/ui/Button.svelte';
	import { formClasses } from './access.js';
	import AccessCard from './AccessCard.svelte';
	import AccessMessage from './AccessMessage.svelte';
	import NewPasswordFields from './NewPasswordFields.svelte';

	interface Props {
		token: string;
		gateway?: AccessGateway;
	}

	let { token, gateway = access }: Props = $props();

	const submission = new Submission();
	let password = $state('');
	let passwordConfirm = $state('');

	async function submit(event: SubmitEvent): Promise<void> {
		await submission.run(
			event,
			() => checkNewPassword(password, passwordConfirm),
			async () => {
				const outcome = await gateway.resetPassword(token, password);
				await goto(
					outcome === 'changed'
						? resolve('/accedi?avviso=password-cambiata')
						: resolve('/accedi?avviso=password-cambiata-dispositivi')
				);
			}
		);
	}
</script>

{#if token === '' || submission.expired}
	<AccessMessage
		title="Siamo spiacenti, il link non è valido"
		text={EXPIRED_LINK}
		to="/password-dimenticata"
		action="Chiedi un nuovo link"
	/>
{:else}
	<AccessCard title="Aggiorna password" message={submission.failure}>
		<form novalidate aria-label="Scelta della nuova password" onsubmit={submit} class={formClasses}>
			<NewPasswordFields focused bind:password bind:passwordConfirm errors={submission.errors} />
			<Button type="submit" disabled={submission.sending} class="w-full">Continua</Button>
		</form>
	</AccessCard>
{/if}
