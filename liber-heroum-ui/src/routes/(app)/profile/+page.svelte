<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { leaveGuard } from '#lib/auth/leave-guard.svelte.js';
	import { auth } from '#lib/auth/auth.svelte.js';
	import { accountName } from '#lib/auth/display.js';
	import AccountHeader from '#lib/components/app/AccountHeader.svelte';
	import DeleteAccountDialog from '#lib/components/app/DeleteAccountDialog.svelte';
	import AvatarDialog from '#lib/components/app/AvatarDialog.svelte';
	import DataExportButton from '#lib/components/app/DataExportButton.svelte';
	import PaymentsSection from '#lib/components/app/PaymentsSection.svelte';
	import ProfileSummary from '#lib/components/app/ProfileSummary.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Container from '#lib/components/ui/Container.svelte';
	import FieldRow from '#lib/components/ui/FieldRow.svelte';
	import ReadOnlyValue from '#lib/components/ui/ReadOnlyValue.svelte';
	import ProgressBar from '#lib/components/ui/ProgressBar.svelte';
	import { storageLabel } from '#lib/plan/storage.js';
	import NoticePopup from '#lib/components/ui/NoticePopup.svelte';
	import SettingsSection from '#lib/components/ui/SettingsSection.svelte';
	import { closeAccount } from '#lib/profile/account.js';
	import { Notice } from '#lib/ui/notice.svelte.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const ids = $props.id();
	const notice = new Notice();
	let editing = $state(false);
	let deleting = $state(false);

	const name = $derived(accountName(auth.user));
	const rows = $derived([
		{
			key: 'email',
			label: 'Email',
			help: 'Il tuo indirizzo email',
			value: auth.user?.email ?? ''
		},
		{
			key: 'plan',
			label: 'Piano',
			help: 'Il tuo piano attuale',
			value: data.profile.premium ? 'Premium' : 'Gratuito'
		},
		{
			key: 'id',
			label: 'Identificativo',
			help: 'Il codice del tuo account, utile se devi chiedere assistenza.',
			value: data.id
		}
	]);

	function logout(): void {
		void leaveGuard.logout();
	}

	function closeAccountNow(): void {
		void closeAccount();
	}

	function askToDelete(): void {
		deleting = true;
	}

	function changePassword(): void {
		void goto(resolve('/cambia-password'));
	}
</script>

<svelte:head>
	<title>Profilo - Liber Heroum</title>
</svelte:head>

<AccountHeader
	title="Il tuo profilo"
	subtitle="Qui trovi i dati con cui accedi. I personaggi e i diari stanno nelle loro pagine."
/>

<Container
	class="flex flex-wrap items-start gap-x-[clamp(24px,4vw,48px)] gap-y-8 pt-[clamp(36px,5vw,56px)] pb-[clamp(64px,9vw,112px)]"
>
	<div
		class="w-full min-w-0 flex-[1_1_280px] max-[899px]:max-w-none max-[899px]:basis-full min-[900px]:max-w-[340px]"
	>
		<ProfileSummary
			{name}
			premium={data.profile.premium}
			onedit={() => {
				editing = true;
			}}
			onlogout={logout}
		/>
	</div>
	<div class="flex min-w-0 flex-[2_1_360px] flex-col gap-8">
		<SettingsSection title="Il tuo account">
			{#each rows as row (row.key)}
				<FieldRow label={row.label} help={row.help} labelId={`${ids}-${row.key}`}>
					<ReadOnlyValue value={row.value} labelledby={`${ids}-${row.key}`} />
				</FieldRow>
			{/each}
			<FieldRow
				label="Spazio"
				help="Le immagini e i PDF del tuo account, rispetto allo spazio del tuo piano."
				labelId={`${ids}-storage`}
				tour="profile-storage"
			>
				<ProgressBar
					tone="stage"
					value={data.profile.storageUsedBytes}
					max={data.profile.storageLimitBytes}
					label={storageLabel(data.profile.storageUsedBytes, data.profile.storageLimitBytes)}
				/>
			</FieldRow>
			<FieldRow
				label="Password"
				help="Cambia la tua password regolarmente."
				labelId={`${ids}-password`}
			>
				<Button variant="outline" size="sm" onclick={changePassword}>Cambia password</Button>
			</FieldRow>
			<FieldRow
				label="Copia dei tuoi dati"
				help="Un file ZIP con le storie e i diari in PDF, le schede, le immagini e i pagamenti."
				labelId={`${ids}-export`}
				tour="profile-export"
			>
				<DataExportButton {notice} />
			</FieldRow>
		</SettingsSection>
		<PaymentsSection />
		<SettingsSection title="Elimina l’account" intro="Una scelta senza ritorno.">
			{#snippet action()}
				<Button variant="dangerOutline" size="sm" onclick={askToDelete}>Elimina account</Button>
			{/snippet}
			<p class="m-0 text-[17px] text-soft">
				Cancella per sempre l’account, i personaggi, i diari, le pagine e le immagini. Non si può
				annullare.
			</p>
		</SettingsSection>
	</div>
</Container>

<AvatarDialog
	open={editing}
	{name}
	onclose={() => {
		editing = false;
	}}
	onsaved={() => {
		editing = false;
		notice.show('Immagine del profilo salvata.');
	}}
/>
<NoticePopup {notice} />

<DeleteAccountDialog
	open={deleting}
	onclose={() => {
		deleting = false;
	}}
	ondeleted={closeAccountNow}
/>
