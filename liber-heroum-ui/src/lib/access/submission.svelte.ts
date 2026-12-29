import { tick } from 'svelte';
import { AccessError, describeProblem, type FieldErrors } from './problems.js';

export class Submission {
	sending = $state(false);
	errors = $state.raw<FieldErrors>({});
	failure = $state<string | null>(null);
	expired = $state(false);

	async run(
		event: SubmitEvent,
		check: () => FieldErrors,
		action: () => Promise<void>
	): Promise<void> {
		event.preventDefault();
		if (this.sending) {
			return;
		}
		const form = event.currentTarget;
		this.failure = null;
		this.errors = check();
		if (Object.keys(this.errors).length === 0) {
			await this.send(action);
		}
		await tick();
		if (form instanceof HTMLFormElement) {
			form.querySelector<HTMLInputElement>('input[aria-invalid="true"]')?.focus();
		}
	}

	async send(action: () => Promise<void>): Promise<void> {
		this.failure = null;
		this.sending = true;
		try {
			await action();
		} catch (cause) {
			this.report(cause);
		} finally {
			this.sending = false;
		}
	}

	clear(): void {
		this.errors = {};
		this.failure = null;
	}

	private report(cause: unknown): void {
		const { field, message } = describeProblem(cause);
		this.expired = cause instanceof AccessError && cause.reason === 'link-expired';
		if (field === null) {
			this.failure = message;
		} else {
			this.errors = { [field]: message };
		}
	}
}
