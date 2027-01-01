<script lang="ts">
	import AccountHeader from '#lib/components/app/AccountHeader.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Container from '#lib/components/ui/Container.svelte';
	import SettingsSection from '#lib/components/ui/SettingsSection.svelte';
	import CompletedMark from '#lib/components/tutorial/CompletedMark.svelte';
	import { TUTORIAL_CHAPTERS } from '#lib/tutorial/chapters.js';
	import { startChapter } from '#lib/tutorial/start.js';
	import { tutorial } from '#lib/tutorial/tutorial.svelte.js';
</script>

<svelte:head>
	<title>Guida · Liber Heroum</title>
</svelte:head>

<AccountHeader
	title="Guida"
	subtitle="Scegli un capitolo: ti accompagna passo per passo nelle pagine vere, e quello che fai resta nel tuo account."
/>

<Container class="flex flex-col gap-6 pt-[clamp(36px,5vw,56px)] pb-[clamp(64px,9vw,112px)]">
	{#each TUTORIAL_CHAPTERS as chapter (chapter.id)}
		<SettingsSection title={chapter.title} intro={chapter.summary}>
			{#snippet action()}
				{@const completed = tutorial.completed(chapter)}
				<div class="flex flex-wrap items-center gap-x-4 gap-y-3">
					{#if completed}
						<span
							aria-hidden="true"
							class="hidden items-center gap-2 font-label text-[13px] font-semibold tracking-[.12em] text-label uppercase [@media(hover:none)]:inline-flex"
						>
							<CompletedMark />
						</span>
					{/if}
					<Button
						size="sm"
						variant={completed ? 'outline' : 'solid'}
						class="group"
						aria-label={completed
							? `Completato, riavvia: ${chapter.title}`
							: `Avvia: ${chapter.title}`}
						onclick={() => {
							void startChapter(chapter);
						}}
					>
						{#if completed}
							<span class="grid place-items-center *:[grid-area:1/1]">
								<span
									class="inline-flex items-center gap-2 group-hover:invisible group-focus-visible:invisible [@media(hover:none)]:hidden"
								>
									<CompletedMark />
								</span>
								<span
									class="invisible group-hover:visible group-focus-visible:visible [@media(hover:none)]:visible"
									>Riavvia</span
								>
							</span>
						{:else}
							Avvia
						{/if}
					</Button>
				</div>
			{/snippet}
		</SettingsSection>
	{/each}
</Container>
