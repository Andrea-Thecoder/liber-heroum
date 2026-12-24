<script lang="ts">
	import { page } from '$app/state';
	import { linkToken } from '#lib/access/links.js';
	import ResetPasswordScreen from '#lib/components/access/ResetPasswordScreen.svelte';
</script>

<ResetPasswordScreen token={linkToken(page.url)} />
