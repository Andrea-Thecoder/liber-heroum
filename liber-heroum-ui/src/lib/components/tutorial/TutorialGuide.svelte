<script lang="ts">
	import { untrack } from 'svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import LinkButton from '#lib/components/ui/LinkButton.svelte';
	import NoticePopup from '#lib/components/ui/NoticePopup.svelte';
	import { fillText } from '#lib/limits/text.js';
	import { findAnchor, isPinned, isWriting, modalOpen } from '#lib/tutorial/anchor.js';
	import { FIRST_STEPS, type TutorialStep } from '#lib/tutorial/chapters.js';
	import { PageLock } from '#lib/tutorial/lock.js';
	import {
		joinBoxes,
		placeBubble,
		scrollToReveal,
		type Box,
		type Size
	} from '#lib/tutorial/placement.js';
	import { tutorial } from '#lib/tutorial/tutorial.svelte.js';
	import { Notice } from '#lib/ui/notice.svelte.js';
	import TutorialBubble from './TutorialBubble.svelte';
	import TutorialSpotlight from './TutorialSpotlight.svelte';

	interface Props {
		route: string | null;
	}

	let { route }: Props = $props();

	const PATIENCE = 6000;
	const LOADING = 400;
	const GROWTH = 8;

	const notice = new Notice();

	let box = $state.raw<Box | null>(null);
	let targetLeft = $state<number | null>(null);
	let covered = $state(false);
	let told = $state(false);
	let viewport = $state.raw<Size>({ width: window.innerWidth, height: window.innerHeight });
	let width = $state(0);
	let height = $state(0);
	let bubble = $state<HTMLElement | null>(null);

	const lock = new PageLock(() => bubble);

	const step = $derived(tutorial.step);
	const previous = $derived.by(() => {
		const full = tutorial.previous?.full;
		return full !== undefined && findAnchor(full) !== null ? null : tutorial.previous;
	});
	const placement = $derived(
		placeBubble(box, { width, height }, viewport, targetLeft ?? box?.left)
	);

	$effect.pre(() => {
		const entered = route;
		untrack(() => {
			tutorial.enter(entered);
		});
	});

	function areaOf(element: HTMLElement, current: TutorialStep): Box {
		const beside = current.beside === undefined ? null : findAnchor(current.beside);
		return joinBoxes(
			[element, ...(beside === null ? [] : [beside])].map((part) => part.getBoundingClientRect())
		);
	}

	function targetIn(element: HTMLElement, current: TutorialStep): Box | null {
		const inside = current.allow
			.map((anchor) => findAnchor(anchor))
			.find((part) => part !== null && element.contains(part));
		return inside?.getBoundingClientRect() ?? null;
	}

	function track(area: Box): void {
		const same =
			box?.left === area.left &&
			box.top === area.top &&
			box.width === area.width &&
			box.height === area.height;
		if (!same) {
			box = area;
		}
	}

	$effect(() => {
		const current = step;
		if (current === null && !tutorial.offering) {
			return;
		}
		let revealed: Size | null = null;
		let frame = 0;
		let missingSince: number | null = null;

		function follow(): void {
			covered = modalOpen();
			if (covered) {
				lock.release();
			}
			if (!covered && current !== null) {
				const { by } = current.advance;
				if (!told && by !== 'button' && by !== 'route' && findAnchor(by) !== null) {
					tutorial.next();
					return;
				}
				if (current.full !== undefined && findAnchor(current.full) !== null) {
					tutorial.skip();
					return;
				}
				const element = findAnchor(current.anchor);
				told = element === null && tutorial.skipping;
				if (told) {
					lock.engage([]);
					box = null;
				} else if (element === null) {
					lock.release();
					box = null;
					missingSince ??= performance.now();
					const missing = performance.now() - missingSince;
					const { opener } = tutorial;
					if (missing > LOADING && opener !== null && findAnchor(opener.anchor) !== null) {
						tutorial.reopen();
						return;
					}
					if (missing > PATIENCE) {
						giveUp();
						return;
					}
				} else {
					missingSince = null;
					lock.engage(current.allow);
					const area = areaOf(element, current);
					const target = targetIn(element, current);
					if (bubble !== null && frame !== 0) {
						const first = revealed === null;
						const turned = revealed?.width !== viewport.width;
						const grown = area.height > (revealed?.height ?? 0) + GROWTH && !isWriting();
						revealed = { width: viewport.width, height: area.height };
						if ((turned || grown) && !isPinned(element)) {
							const size = { width: bubble.offsetWidth, height: bubble.offsetHeight };
							window.scrollBy({
								top: scrollToReveal(area, size, viewport, target, grown && !first)
							});
						}
					}
					track(area);
					targetLeft = target?.left ?? null;
				}
			}
			frame = requestAnimationFrame(follow);
		}

		untrack(follow);
		return () => {
			cancelAnimationFrame(frame);
			lock.release();
			box = null;
			told = false;
		};
	});

	function giveUp(): void {
		tutorial.leave();
		notice.show(
			'Il tutorial si è fermato: qui manca quello che serve per continuare. Puoi riprovare dalla Guida.'
		);
	}

	function leave(): void {
		tutorial.leave();
		notice.show('Lo ritrovi nella Guida, dal menu dell’account.');
	}
</script>

<svelte:window
	onresize={() => {
		viewport = { width: window.innerWidth, height: window.innerHeight };
	}}
/>

{#if !covered && step !== null && (box !== null || told)}
	<TutorialSpotlight {box} />
	{#key step.id}
		<TutorialBubble
			title={step.title}
			text={fillText(step.text)}
			note={told ? 'Solo da leggere: qui non c’è ancora niente da mostrare.' : undefined}
			step={tutorial.count ?? undefined}
			{placement}
			bind:element={bubble}
			bind:width
			bind:height
			onclose={leave}
		>
			{#snippet actions()}
				<LinkButton onclick={leave} class="mr-auto min-w-[44px]">Esci</LinkButton>
				{#if previous !== null}
					<Button
						variant="outline"
						size="sm"
						onclick={() => {
							tutorial.back();
						}}
					>
						Indietro
					</Button>
				{/if}
				{#if told || step.advance.by === 'button'}
					<Button
						size="sm"
						onclick={() => {
							tutorial.next();
						}}
					>
						{tutorial.last ? 'Fine' : 'Avanti'}
					</Button>
				{:else}
					<Button
						variant="outline"
						size="sm"
						onclick={() => {
							tutorial.skip();
						}}
					>
						Salta
					</Button>
				{/if}
			{/snippet}
		</TutorialBubble>
	{/key}
{:else if !covered && tutorial.offering}
	<TutorialBubble
		title="Facciamo un giro?"
		text="In pochi passi crei un personaggio, gli apri un diario e scrivi la prima riga. Quello che fai resta davvero nel tuo account."
		placement={{ at: 'bottom' }}
		takeFocus={false}
		onclose={leave}
	>
		{#snippet actions()}
			<Button variant="outline" size="sm" onclick={leave}>Non ora</Button>
			<Button
				size="sm"
				onclick={() => {
					tutorial.start(FIRST_STEPS);
				}}
			>
				Inizia
			</Button>
		{/snippet}
	</TutorialBubble>
{/if}

<NoticePopup {notice} />
