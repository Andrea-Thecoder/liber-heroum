<script lang="ts">
	import { page } from '$app/state';
	import { loginNotice } from '#lib/access/links.js';
	import { returnPath } from '#lib/auth/return-path.js';
	import LoginScreen from '#lib/components/access/LoginScreen.svelte';
</script>

<LoginScreen destination={returnPath(page.url)} notice={loginNotice(page.url)} />
