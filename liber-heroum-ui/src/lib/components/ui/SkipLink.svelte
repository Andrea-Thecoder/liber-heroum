<script lang="ts">
	import { CONTENT_ID } from './skip-link.js';

	function skip(event: MouseEvent): void {
		event.preventDefault();
		const content = document.getElementById(CONTENT_ID);
		content?.focus();
		content?.scrollIntoView();
	}
</script>

<a
	href={`#${CONTENT_ID}`}
	onclick={skip}
	class="fixed top-3 left-3 z-50 inline-flex min-h-[44px] -translate-y-[200%] items-center rounded-[4px] border border-(color:--btn-border) px-5 font-label text-[14px] font-semibold tracking-[.12em] text-btn-ink uppercase no-underline surface-btn focus:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orn print:hidden"
>
	Salta al contenuto
</a>
