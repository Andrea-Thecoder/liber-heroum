<script lang="ts">
	import { page } from '$app/state';
	import { returnPath } from '#lib/auth/return-path.js';
	import ConfirmPasswordScreen from '#lib/components/access/ConfirmPasswordScreen.svelte';
</script>

<ConfirmPasswordScreen destination={returnPath(page.url)} />
