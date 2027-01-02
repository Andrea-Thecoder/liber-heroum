<script lang="ts">
	import { resolve } from '$app/paths';
	import { checkLogin } from '#lib/access/checks.js';
	import { access, type AccessGateway } from '#lib/access/gateway.js';
	import { openFresh } from '#lib/auth/navigation.js';
	import { Submission } from '#lib/access/submission.svelte.js';
	import Button from '#lib/components/ui/Button.svelte';
	import { formClasses, infoLineClasses, linkClasses } from './access.js';
	import AccessCard from './AccessCard.svelte';
	import AccessCheck from './AccessCheck.svelte';
	import AccessField from './AccessField.svelte';
	import CheckEmailScreen from './CheckEmailScreen.svelte';

	interface Props {
		destination: string;
		notice?: string | null;
		gateway?: AccessGateway;
	}

	let { destination, notice = null, gateway = access }: Props = $props();

	const submission = new Submission();
	let identifier = $state('');
	let password = $state('');
	let remember = $state(false);
	let unverified = $state(false);

	const wrong = $derived(submission.errors.identifier !== undefined);

	async function submit(event: SubmitEvent): Promise<void> {
		await submission.run(
			event,
			() => checkLogin({ identifier, password }),
			async () => {
				const credentials = { identifier: identifier.trim(), password, remember };
				password = '';
				if ((await gateway.login(credentials)) === 'email-not-verified') {
					unverified = true;
					return;
				}
				openFresh(destination);
			}
		);
	}
</script>

{#if unverified}
	<CheckEmailScreen identifier={identifier.trim()} {gateway} />
{:else}
	<AccessCard
		title="La tua avventura ti attende"
		homeLink
		message={submission.failure ?? (wrong ? null : notice)}
		tone={submission.failure === null ? 'status' : 'alert'}
	>
		<form novalidate aria-label="Accesso" onsubmit={submit} class={formClasses}>
			<AccessField
				label="Email"
				type="email"
				autocomplete="username"
				focused
				bind:value={identifier}
				error={submission.errors.identifier}
			/>
			<AccessField
				label="Password"
				type="password"
				autocomplete="current-password"
				bind:value={password}
				invalid={wrong}
			/>
			<div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
				<AccessCheck label="Ricordami" bind:checked={remember} />
				<a href={resolve('/password-dimenticata')} class={[linkClasses, 'text-base']}>
					Password dimenticata?
				</a>
			</div>
			<Button type="submit" disabled={submission.sending} class="w-full">Accedi</Button>
		</form>
		{#snippet info()}
			<div class={infoLineClasses}>
				Non hai un account?
				<a href={resolve('/registrati')} class={linkClasses}>Registrati</a>
			</div>
		{/snippet}
	</AccessCard>
{/if}
