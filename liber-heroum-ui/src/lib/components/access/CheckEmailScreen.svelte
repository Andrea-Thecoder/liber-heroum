<script lang="ts">
	import { onDestroy } from 'svelte';
	import { access, type AccessGateway } from '#lib/access/gateway.js';
	import { AccessError, describeProblem } from '#lib/access/problems.js';
	import LinkButton from '#lib/components/ui/LinkButton.svelte';
	import AccessCard from './AccessCard.svelte';

	const COOLDOWN_SECONDS = 60;

	interface Props {
		identifier: string;
		address?: string;
		gateway?: AccessGateway;
	}

	let { identifier, address, gateway = access }: Props = $props();

	let sending = $state(false);
	let cooldown = $state(0);
	let message = $state<string | null>(null);
	let tone = $state<'status' | 'alert'>('status');
	let countdown: ReturnType<typeof setInterval> | undefined;

	function startCooldown(): void {
		clearInterval(countdown);
		cooldown = COOLDOWN_SECONDS;
		countdown = setInterval(() => {
			cooldown -= 1;
			if (cooldown <= 0) {
				clearInterval(countdown);
			}
		}, 1000);
	}

	async function resend(): Promise<void> {
		sending = true;
		message = null;
		try {
			await gateway.resendVerification(identifier);
			tone = 'status';
			message = 'Ti abbiamo scritto di nuovo: apri il link per confermare.';
			startCooldown();
		} catch (cause) {
			tone = 'alert';
			message = describeProblem(cause).message;
			if (cause instanceof AccessError && cause.reason === 'too-soon') {
				startCooldown();
			}
		} finally {
			sending = false;
		}
	}

	onDestroy(() => {
		clearInterval(countdown);
	});
</script>

<AccessCard title="Verifica l’email" {message} {tone}>
	<p class="m-0 text-center [overflow-wrap:anywhere]">
		{#if address === undefined}
			Prima di entrare devi verificare il tuo indirizzo email. Apri il link che ti abbiamo mandato
			quando ti sei registrato, oppure premi «Rinvia email» per riceverne uno nuovo.
		{:else}
			Devi verificare il tuo indirizzo email per attivare il tuo utente. Ti è stata inviata una
			email con le istruzioni per la verifica del tuo indirizzo {address}.
		{/if}
	</p>
	{#snippet info()}
		<p class="m-0">Non hai ricevuto l’email?</p>
		<LinkButton disabled={sending || cooldown > 0} onclick={() => void resend()}>
			{cooldown > 0 ? `Rinvia email tra ${String(cooldown)} s` : 'Rinvia email'}
		</LinkButton>
	{/snippet}
</AccessCard>
