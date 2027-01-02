<script lang="ts">
	import { onMount } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import AppFooter from '#lib/components/app/AppFooter.svelte';
	import AppHeader from '#lib/components/app/AppHeader.svelte';
	import TutorialGuide from '#lib/components/tutorial/TutorialGuide.svelte';
	import LeaveDialog from '#lib/components/ui/LeaveDialog.svelte';
	import { CONTENT_ID } from '#lib/components/ui/skip-link.js';
	import { leaveGuard } from '#lib/auth/leave-guard.svelte.js';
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
		<main id={CONTENT_ID} tabindex="-1" class="focus:outline-none">
			{@render children()}
		</main>
	</div>
	{#if !openDiary}
		<AppFooter />
	{/if}
	<TutorialGuide route={page.route.id} />
	<LeaveDialog
		open={leaveGuard.asking}
		title="Testo non ancora salvato"
		subtitle="Non riesco a salvarlo online. La copia è solo su questo dispositivo e uscendo viene cancellata: lo perdi."
		leaveLabel="Esci e perdi il testo"
		onstay={() => {
			leaveGuard.stay();
		}}
		onleave={() => {
			void leaveGuard.leave();
		}}
	/>
</div>
