<script lang="ts">
	import type { DiaryKeywordList } from '#lib/book/diary-keywords.svelte.js';
	import Button from '#lib/components/ui/Button.svelte';
	import Icon from '#lib/components/ui/Icon.svelte';
	import SearchField from '#lib/components/ui/SearchField.svelte';
	import SubHeading from '#lib/components/ui/SubHeading.svelte';
	import { siteLimits } from '#lib/limits/limits.svelte.js';

	interface Props {
		list: DiaryKeywordList;
		onopen: () => void;
		ongo: (page: number) => void;
		class?: string;
	}

	let { list, onopen, ongo, class: className = '' }: Props = $props();

	const contentId = $props.id();

	let open = $state(false);

	function toggle(): void {
		open = !open;
		if (open) {
			onopen();
		}
	}
</script>

<section
	data-tour="diary-keywords"
	aria-labelledby="diary-keywords-title"
	class={[
		'min-w-0 rounded-[6px] border border-(--field-border) bg-(--field-bg) text-ink',
		className
	]}
>
	<SubHeading as="h2" size="sm" id="diary-keywords-title">
		<button
			type="button"
			aria-expanded={open}
			aria-controls={contentId}
			onclick={toggle}
			class="flex min-h-[60px] w-full cursor-pointer items-center justify-between gap-4 px-4 py-3 text-left"
		>
			<span>
				Parole chiave del diario{#if list.total !== null}&nbsp;({list.total}){/if}
			</span>
			<Icon
				size={22}
				strokeWidth={2}
				class={`flex-none text-orn transition-transform ${open ? 'rotate-180' : ''}`}
			>
				<path d="M6 9l6 6 6-6" />
			</Icon>
		</button>
	</SubHeading>
	<div id={contentId} hidden={!open} class="px-4 pb-4">
		<div class="flex flex-col gap-3">
			<SearchField
				label="Cerca in questo diario"
				bind:value={
					() => list.draft,
					(text: string) => {
						list.type(text);
					}
				}
				maxlength={siteLimits.value.diary.maxKeywordLength}
			/>
			{#if list.status === 'error' && list.items.length === 0}
				<p role="alert" class="m-0 text-base text-label">{list.error}</p>
				<Button
					variant="outline"
					size="sm"
					class="self-start"
					onclick={() => {
						void list.reload();
					}}
				>
					Riprova
				</Button>
			{:else if list.status === 'loading' && list.items.length === 0}
				<p role="status" class="m-0 text-base text-soft">
					Caricamento delle parole chiave in corso
				</p>
			{:else if list.items.length === 0 && list.filter !== ''}
				<p role="status" class="m-0 text-base [overflow-wrap:anywhere] text-soft">
					Nessuna parola chiave di questo diario contiene «{list.filter}».
				</p>
			{:else if list.items.length === 0}
				<p class="m-0 text-base text-soft">
					Nessuna parola chiave ancora: segnane una nel testo con la chiave nella barra e la ritrovi
					qui, con le sue pagine.
				</p>
			{:else}
				<div class="max-h-[min(400px,60vh)] [scrollbar-width:thin] overflow-y-auto">
					<ul class="m-0 list-none p-0">
						{#each list.items as { keyword, pageNumbers }, index (index)}
							<li
								class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-(--field-border) py-1.5 first:border-t-0 [@media(max-height:519px)]:justify-start"
							>
								<span class="max-w-full min-w-0 text-[18px] [overflow-wrap:anywhere]"
									>{keyword}</span
								>
								<span class="flex flex-wrap items-center gap-1.5 text-base text-soft">
									{pageNumbers.length === 1 ? 'pagina' : 'pagine'}
									{#each pageNumbers as number (number)}
										<button
											type="button"
											aria-label={`${keyword}, vai alla pagina ${String(number)}`}
											onclick={() => {
												ongo(number);
											}}
											class="inline-flex size-[44px] cursor-pointer items-center justify-center rounded-full border border-(--field-border) bg-(--chip-bg) text-base text-ink hover:opacity-80"
										>
											{number}
										</button>
									{/each}
								</span>
							</li>
						{/each}
					</ul>
					{#if list.hasMore}
						<Button
							variant="outline"
							size="sm"
							class="mt-3"
							disabled={list.loadingMore}
							onclick={() => {
								void list.loadMore();
							}}
						>
							Mostra altre parole chiave
						</Button>
					{/if}
				</div>
				{#if list.error !== null}
					<p role="alert" class="m-0 text-base text-label">{list.error}</p>
				{/if}
			{/if}
		</div>
	</div>
</section>
