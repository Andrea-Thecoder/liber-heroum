<script lang="ts">
	import { onMount } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import AppFooter from '#lib/components/app/AppFooter.svelte';
	import AppHeader from '#lib/components/app/AppHeader.svelte';
	import TutorialGuide from '#lib/components/tutorial/TutorialGuide.svelte';
	import { watchAccount } from '#lib/auth/account-watch.js';
	import { preferences } from '#lib/settings/preferences.svelte.js';
	import { lastPlace } from '#lib/ui/last-place.svelte.js';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	const bareRoutes: readonly (string | null)[] = [
		'/(app)/diaries/[diaryId]',
		'/(app)/characters/[characterId]/background'
	];
	const openDiary = $derived(bareRoutes.includes(page.route.id));

	onMount(() => watchAccount());

	afterNavigate(({ to }) => {
		if (to !== null) {
			lastPlace.record(to.url);
		}
	});

	$effect(() => {
		if (preferences.value.reduceMotion) {
			document.documentElement.dataset['motion'] = 'reduced';
		} else {
			delete document.documentElement.dataset['motion'];
		}
	});
</script>

<div class="relative flex min-h-dvh flex-col overflow-x-clip surface-page">
	<div
		aria-hidden="true"
		class="pointer-events-none absolute inset-x-0 top-0 h-[36rem] surface-hero print:hidden"
	></div>
	<div class="relative flex-1">
		<div class="print:hidden">
			<AppHeader />
		</div>
		<main>
			{@render children()}
		</main>
	</div>
	{#if !openDiary}
		<AppFooter />
	{/if}
	<TutorialGuide route={page.route.id} />
</div>
