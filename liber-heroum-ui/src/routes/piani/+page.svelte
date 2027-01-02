<script lang="ts">
	import { resolve } from '$app/paths';
	import InfoPage from '#lib/components/info/InfoPage.svelte';
	import PlanCard from '#lib/components/info/PlanCard.svelte';
	import PlanTable from '#lib/components/info/PlanTable.svelte';
	import { buttonClasses } from '#lib/components/ui/button.js';
	import SettingsSection from '#lib/components/ui/SettingsSection.svelte';
	import SubHeading from '#lib/components/ui/SubHeading.svelte';
	import { currentPlans } from '#lib/info/plans.js';

	const data = $derived(currentPlans());
</script>

<svelte:head>
	<title>Piani - Liber Heroum</title>
	<meta
		name="description"
		content="Il piano gratuito ti offre le basi per forgiare la tua leggenda. Con il Premium, in arrivo, avrai più spazio, personaggi e diari senza limiti."
	/>
</svelte:head>

<InfoPage
	eyebrow="Piani"
	title="Piani e prezzi"
	lead="Il piano gratuito ti offre le basi per forgiare la tua leggenda. Con il Premium, in arrivo, avrai più spazio, personaggi e diari senza limiti."
>
	<div class="flex flex-col gap-[clamp(40px,6vw,72px)]">
		<div class="grid gap-7 min-[761px]:grid-cols-2">
			{#each data.plans as plan (plan.id)}
				<PlanCard {plan} />
			{/each}
		</div>
		<section aria-labelledby="confronto" class="flex flex-col gap-4">
			<SubHeading as="h2" id="confronto">Confronto tra i piani</SubHeading>
			<p class="m-0 text-soft">
				Le funzioni e i limiti indicati sono provvisori e potranno cambiare.
			</p>
			<PlanTable groups={data.groups} note={data.note} />
		</section>
		<SettingsSection
			title="Hai dubbi su cosa ti serve?"
			intro="Comincia dal piano gratuito: è già completo per scrivere. Per tutto il resto, c’è la pagina delle domande frequenti."
		>
			<a href={resolve('/faq')} class={[buttonClasses('outline', 'md'), 'no-underline']}>
				Domande frequenti
			</a>
		</SettingsSection>
	</div>
</InfoPage>
