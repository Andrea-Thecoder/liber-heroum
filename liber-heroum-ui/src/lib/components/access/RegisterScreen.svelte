<script lang="ts">
	import { resolve } from '$app/paths';
	import { checkRegistration } from '#lib/access/checks.js';
	import { access, type AccessGateway, type Registration } from '#lib/access/gateway.js';
	import { Submission } from '#lib/access/submission.svelte.js';
	import Button from '#lib/components/ui/Button.svelte';
	import { infoLineClasses, linkClasses } from './access.js';
	import AccessCard from './AccessCard.svelte';
	import AccessField from './AccessField.svelte';
	import CheckEmailScreen from './CheckEmailScreen.svelte';

	interface Props {
		gateway?: AccessGateway;
	}

	let { gateway = access }: Props = $props();

	const submission = new Submission();
	let username = $state('');
	let email = $state('');
	let firstName = $state('');
	let lastName = $state('');
	let password = $state('');
	let passwordConfirm = $state('');
	let registered = $state(false);

	const registration = $derived<Registration>({
		username: username.trim(),
		email: email.trim(),
		firstName: firstName.trim(),
		lastName: lastName.trim(),
		password
	});

	async function submit(event: SubmitEvent): Promise<void> {
		await submission.run(
			event,
			() => checkRegistration(registration, passwordConfirm),
			async () => {
				await gateway.register(registration);
				password = '';
				passwordConfirm = '';
				registered = true;
			}
		);
	}
</script>

{#if registered}
	<CheckEmailScreen identifier={registration.email} address={registration.email} {gateway} />
{:else}
	<AccessCard title="Crea il tuo account" width="lg" requiredFields message={submission.failure}>
		<form
			novalidate
			aria-label="Registrazione"
			onsubmit={submit}
			class="grid grid-cols-1 gap-x-5 gap-y-5 min-[640px]:grid-cols-2"
		>
			<AccessField
				label="Nome utente"
				autocomplete="username"
				required
				bind:value={username}
				error={submission.errors.username}
			/>
			<AccessField
				label="Email"
				type="email"
				autocomplete="email"
				required
				bind:value={email}
				error={submission.errors.email}
			/>
			<AccessField
				label="Nome"
				autocomplete="given-name"
				required
				bind:value={firstName}
				error={submission.errors.firstName}
			/>
			<AccessField
				label="Cognome"
				autocomplete="family-name"
				required
				bind:value={lastName}
				error={submission.errors.lastName}
			/>
			<AccessField
				label="Password"
				type="password"
				autocomplete="new-password"
				required
				bind:value={password}
				error={submission.errors.password}
			/>
			<AccessField
				label="Conferma password"
				type="password"
				autocomplete="new-password"
				required
				bind:value={passwordConfirm}
				error={submission.errors.passwordConfirm}
			/>
			<p class="col-span-full m-0 text-base text-soft">
				Registrandoti dichiari di aver letto l’<a
					href={resolve('/privacy')}
					target="_blank"
					rel="noopener noreferrer"
					class="text-soft underline underline-offset-4 hover:opacity-80"
					>informativa sulla privacy</a
				>.
			</p>
			<Button type="submit" disabled={submission.sending} class="col-span-full w-full">
				Registrati
			</Button>
		</form>
		{#snippet info()}
			<div class={infoLineClasses}>
				Hai già un account?
				<a href={resolve('/accedi')} class={linkClasses}>Accedi</a>
			</div>
		{/snippet}
	</AccessCard>
{/if}
