<script lang="ts">
	import { access } from '#lib/access/gateway.js';
	import { AccessError, describeProblem } from '#lib/access/problems.js';
	import { getApi } from '#lib/api/index.js';
	import AccessField from '#lib/components/access/AccessField.svelte';
	import ConfirmDeleteDialog from '#lib/components/ui/ConfirmDeleteDialog.svelte';
	import { deleteAccount, RecentLoginRequiredError } from '#lib/profile/api.js';

	interface Props {
		open: boolean;
		onclose: () => void;
		ondeleted: () => void;
	}

	let { open, onclose, ondeleted }: Props = $props();

	let password = $state('');
	let refused = $state(false);

	function close(): void {
		password = '';
		refused = false;
		onclose();
	}

	async function checkPassword(): Promise<void> {
		refused = false;
		try {
			await access.confirmPassword(password);
		} catch (cause) {
			refused = cause instanceof AccessError && cause.reason === 'password-wrong';
			throw new Error(describeProblem(cause).message, { cause });
		}
	}

	async function confirm(): Promise<void> {
		await checkPassword();
		try {
			await deleteAccount(getApi());
		} catch (cause) {
			if (cause instanceof RecentLoginRequiredError) {
				throw new Error(
					'Non riesco a confermare il tuo accesso. Esci, rientra con la password e riprova.',
					{ cause }
				);
			}
			throw cause;
		}
		ondeleted();
	}
</script>

<ConfirmDeleteDialog
	{open}
	onclose={close}
	onconfirm={confirm}
	confirmDisabled={password === ''}
	title="Eliminare l’account?"
	subtitle="Stai per cancellare tutto quello che hai creato."
	consequences={[
		'tutti i tuoi personaggi;',
		'tutti i loro diari, con ogni pagina scritta;',
		'le schede in PDF e le immagini che hai caricato;',
		'il tuo accesso: non potrai più entrare con questo account.'
	]}
	fallbackError="Non riesco a eliminare l’account."
>
	<p class="mx-0 mt-0 mb-4 text-[18px] text-ink">
		Per confermare che sei tu, scrivi la tua password.
	</p>
	<AccessField
		label="Password"
		type="password"
		autocomplete="current-password"
		bind:value={password}
		invalid={refused}
	/>
</ConfirmDeleteDialog>
