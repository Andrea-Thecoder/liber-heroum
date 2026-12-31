<script lang="ts">
	import { resolve } from '$app/paths';
	import type { KeywordPage } from '#lib/book/keyword-pages.js';
	import type { KeywordPageList } from '#lib/book/keyword-pages.svelte.js';
	import { spreadOf } from '#lib/book/spread.js';
	import Button from '#lib/components/ui/Button.svelte';
	import LinkButton from '#lib/components/ui/LinkButton.svelte';
	import SearchField from '#lib/components/ui/SearchField.svelte';
	import SubHeading from '#lib/components/ui/SubHeading.svelte';
	import { buttonClasses } from '#lib/components/ui/button.js';
	import { siteLimits } from '#lib/limits/limits.svelte.js';
	import { formatDate } from '#lib/sheets/format.js';

	interface Props {
		list: KeywordPageList;
		hint: string;
		ongo?: ((page: number) => void) | undefined;
		class?: string;
	}

	let { list, hint, ongo, class: className = '' }: Props = $props();

	const titleId = $props.id();

	const count = $derived(
		list.totalRows === 1 ? '1 pagina trovata' : `${String(list.totalRows)} pagine trovate`
	);

	function address(page: KeywordPage): `/(app)/diaries/[diaryId]?${string}` {
		const number = String(page.pageNumber);
		return `/(app)/diaries/[diaryId]?vista=${String(spreadOf(page.pageNumber))}&pagina=${number}`;
	}
</script>

<section aria-labelledby={titleId} class={['flex min-w-0 flex-col gap-3', className]}>
	<SubHeading as="h2" size="sm" id={titleId}>Parole chiave</SubHeading>
	<form
		role="search"
		aria-labelledby={titleId}
		class="flex flex-wrap items-center gap-x-4 gap-y-3"
		onsubmit={(event) => {
			event.preventDefault();
			void list.search();
		}}
	>
		<SearchField
			label="Cerca tra le parole chiave"
			bind:value={list.draft}
			maxlength={siteLimits.value.diary.maxKeywordLength}
			class="flex-[1_1_240px]"
		/>
		<Button type="submit" size="sm">Cerca</Button>
		{#if list.keyword !== ''}
			<LinkButton
				onclick={() => {
					list.clear();
				}}
			>
				Chiudi la ricerca
			</LinkButton>
		{/if}
	</form>
	{#if list.keyword === ''}
		<p class="m-0 text-base text-soft">{hint}</p>
	{:else if list.status === 'loading'}
		<p role="status" class="m-0 text-base text-soft">Cerco…</p>
	{:else if list.status === 'error'}
		<p role="alert" class="m-0 text-base text-label">{list.error}</p>
	{:else if list.items.length === 0}
		<p role="status" class="m-0 text-base [overflow-wrap:anywhere] text-soft">
			Nessuna parola chiave contiene «{list.keyword}».
		</p>
	{:else}
		<p role="status" class="m-0 text-base text-soft">{count}</p>
		<ul class="m-0 flex list-none flex-col gap-3 p-0">
			{#each list.items as page (page.id)}
				<li
					class="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 rounded-[6px] border border-(--field-border) bg-(--field-bg) px-4 py-3"
				>
					<div class="min-w-0 flex-[1_1_200px]">
						{#if ongo === undefined}
							<p class="m-0 text-[18px] [overflow-wrap:anywhere] text-ink">{page.diaryTitle}</p>
							<p class="m-0 text-base [overflow-wrap:anywhere] text-soft">
								Diario di {page.characterName}
							</p>
						{/if}
						<p class="m-0 text-base text-soft">
							Pagina {page.pageNumber} · Scritto in data {formatDate(page.contentUpdatedAt)}
						</p>
					</div>
					{#if ongo === undefined}
						<a
							href={resolve(address(page), { diaryId: page.diaryId })}
							aria-label={`Vai alla pagina ${String(page.pageNumber)} di ${page.diaryTitle}`}
							class={buttonClasses('outline', 'sm')}
						>
							Vai alla pagina
						</a>
					{:else}
						<Button
							variant="outline"
							size="sm"
							aria-label={`Vai alla pagina ${String(page.pageNumber)}`}
							onclick={() => {
								ongo(page.pageNumber);
							}}
						>
							Vai alla pagina
						</Button>
					{/if}
				</li>
			{/each}
		</ul>
		{#if list.error !== null}
			<p role="alert" class="m-0 text-base text-label">{list.error}</p>
		{/if}
		{#if list.hasMore}
			<Button
				variant="outline"
				size="sm"
				class="self-start"
				disabled={list.loadingMore}
				onclick={() => {
					void list.loadMore();
				}}
			>
				Mostra altre pagine
			</Button>
		{/if}
	{/if}
</section>
