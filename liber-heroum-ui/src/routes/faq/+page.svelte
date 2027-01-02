<script lang="ts">
	import { resolve } from '$app/paths';
	import FaqBrowser from '#lib/components/info/FaqBrowser.svelte';
	import InfoPage from '#lib/components/info/InfoPage.svelte';
	import { buttonClasses } from '#lib/components/ui/button.js';
	import SearchField from '#lib/components/ui/SearchField.svelte';
	import SettingsSection from '#lib/components/ui/SettingsSection.svelte';
	import { currentFaq } from '#lib/info/faq.js';

	let query = $state('');
</script>

<svelte:head>
	<title>Domande frequenti - Liber Heroum</title>
	<meta
		name="description"
		content="Le risposte alle domande più frequenti su Liber Heroum: come si scrive, le schede, l’account e i piani."
	/>
</svelte:head>

<InfoPage
	eyebrow="Domande frequenti"
	title="Le risposte che cerchi."
	lead="Le risposte alle domande più comuni, divise per argomento."
>
	{#snippet extra()}
		<SearchField label="Cerca nelle domande" bind:value={query} class="max-w-[32rem]" />
	{/snippet}
	<div class="flex flex-col gap-[clamp(40px,6vw,72px)]">
		<FaqBrowser groups={currentFaq()} {query} />
		<SettingsSection
			title="Non trovi quello che cerchi?"
			intro="Invia un feedback o consulta la pagina Contatti."
		>
			<div class="flex flex-wrap gap-4">
				<a href={resolve('/feedback')} class={[buttonClasses('solid', 'md'), 'no-underline']}>
					Lascia un feedback
				</a>
				<a href={resolve('/contatti')} class={[buttonClasses('outline', 'md'), 'no-underline']}>
					Contatti
				</a>
			</div>
		</SettingsSection>
	</div>
</InfoPage>
