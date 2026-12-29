<script lang="ts">
	import { passwordMatch, passwordRules } from '#lib/access/password-rules.js';
	import type { FieldErrors } from '#lib/access/problems.js';
	import AccessField from './AccessField.svelte';
	import PasswordRules from './PasswordRules.svelte';

	interface Props {
		password?: string;
		passwordConfirm?: string;
		errors: FieldErrors;
		label?: string;
		required?: boolean;
		focused?: boolean;
	}

	let {
		password = $bindable(''),
		passwordConfirm = $bindable(''),
		errors,
		label = 'Nuova password',
		required = false,
		focused = false
	}: Props = $props();
</script>

<AccessField
	{label}
	type="password"
	autocomplete="new-password"
	{required}
	{focused}
	bind:value={password}
	error={errors.password}
>
	{#snippet hint()}<PasswordRules
			label="Regole della password"
			rules={passwordRules(password)}
		/>{/snippet}
</AccessField>
<AccessField
	label="Conferma password"
	type="password"
	autocomplete="new-password"
	{required}
	bind:value={passwordConfirm}
	error={errors.passwordConfirm}
>
	{#snippet hint()}
		<PasswordRules
			label="Conferma della password"
			rules={[passwordMatch(password, passwordConfirm)]}
		/>
	{/snippet}
</AccessField>
