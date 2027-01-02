<script lang="ts">
	import { resolve } from '$app/paths';
	import { checkNewPassword, checkRegistrationData } from '#lib/access/checks.js';
	import { access, type AccessGateway, type Registration } from '#lib/access/gateway.js';
	import { describeProblem } from '#lib/access/problems.js';
	import { Submission } from '#lib/access/submission.svelte.js';
	import Button from '#lib/components/ui/Button.svelte';
	import { infoLineClasses, linkClasses } from './access.js';
	import AccessCard from './AccessCard.svelte';
	import AccessField from './AccessField.svelte';
	import CheckEmailScreen from './CheckEmailScreen.svelte';
	import NewPasswordFields from './NewPasswordFields.svelte';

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
	let step = $state<1 | 2>(1);
	let returned = $state(false);
	let registered = $state(false);

	const registration = $derived<Registration>({
		username: username.trim(),
		email: email.trim(),
		firstName: firstName.trim(),
		lastName: lastName.trim(),
		password
	});

	async function register(): Promise<void> {
		try {
			await gateway.register(registration);
		} catch (cause) {
			if (describeProblem(cause).field === 'email') {
				step = 1;
			}
			throw cause;
		}
		password = '';
		passwordConfirm = '';
		registered = true;
	}

	function goOn(): Promise<void> {
		returned = false;
		step = 2;
		return Promise.resolve();
	}

	function goBack(): void {
		submission.clear();
		returned = true;
		step = 1;
	}

	async function submit(event: SubmitEvent): Promise<void> {
		if (step === 1) {
			await submission.run(event, () => checkRegistrationData(registration), goOn);
		} else {
			await submission.run(event, () => checkNewPassword(password, passwordConfirm), register);
		}
	}
</script>

{#if registered}
	<CheckEmailScreen identifier={registration.email} address={registration.email} {gateway} />
{:else}
	<AccessCard
		title="Crea il tuo account"
		width="lg"
		requiredFields
		homeLink
		message={submission.failure}
	>
		<form
			novalidate
			aria-label="Registrazione"
			onsubmit={submit}
			class="grid grid-cols-1 gap-x-5 gap-y-5 min-[640px]:grid-cols-2"
		>
			<p role="status" class="col-span-full m-0 text-center text-soft">
				Passo {step} di 2 - {step === 1 ? 'I tuoi dati' : 'La password'}
			</p>
			{#if step === 1}
				<AccessField
					label="Nome utente"
					autocomplete="nickname"
					required
					focused={returned}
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
				<Button type="submit" class="col-span-full w-full">Continua</Button>
			{:else}
				<input type="email" autocomplete="username" value={registration.email} readonly hidden />
				<NewPasswordFields
					label="Password"
					required
					focused
					bind:password
					bind:passwordConfirm
					errors={submission.errors}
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
				<div class="col-span-full flex flex-col gap-3 min-[480px]:flex-row">
					<Button
						type="submit"
						disabled={submission.sending}
						class="min-[480px]:order-2 min-[480px]:flex-1"
					>
						Registrati
					</Button>
					<Button
						variant="outline"
						disabled={submission.sending}
						onclick={goBack}
						class="min-h-[54px]! text-[15px]! min-[480px]:order-1 min-[480px]:flex-1"
					>
						Indietro
					</Button>
				</div>
			{/if}
		</form>
		{#snippet info()}
			<div class={infoLineClasses}>
				Hai già un account?
				<a href={resolve('/accedi')} class={linkClasses}>Accedi</a>
			</div>
			<p class="mx-0 mt-4 mb-0">Il sito è in beta: le funzionalità potranno cambiare.</p>
		{/snippet}
	</AccessCard>
{/if}
