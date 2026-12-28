<script lang="ts">
	import type { FieldErrors } from '#lib/access/problems.js';
	import AccessField from './AccessField.svelte';

	interface Props {
		password?: string;
		passwordConfirm?: string;
		errors: FieldErrors;
		focused?: boolean;
	}

	let {
		password = $bindable(''),
		passwordConfirm = $bindable(''),
		errors,
		focused = false
	}: Props = $props();
</script>

<AccessField
	label="Nuova password"
	type="password"
	autocomplete="new-password"
	{focused}
	bind:value={password}
	error={errors.password}
/>
<AccessField
	label="Conferma password"
	type="password"
	autocomplete="new-password"
	bind:value={passwordConfirm}
	error={errors.passwordConfirm}
/>
