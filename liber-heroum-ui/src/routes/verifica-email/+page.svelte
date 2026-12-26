<script lang="ts">
	import { page } from '$app/state';
	import { linkToken } from '#lib/access/links.js';
	import EmailLinkScreen from '#lib/components/access/EmailLinkScreen.svelte';
</script>

<EmailLinkScreen token={linkToken(page.url)} />
