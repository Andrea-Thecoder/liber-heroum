export class SessionStore {
	private remember: boolean | undefined;

	rememberSession(value: boolean): void {
		this.remember = value;
	}

	getItem(key: string): string | null {
		return sessionStorage.getItem(key) ?? localStorage.getItem(key);
	}

	setItem(key: string, value: string): void {
		const lasting = this.remember ?? localStorage.getItem(key) !== null;
		const [chosen, other] = lasting
			? [localStorage, sessionStorage]
			: [sessionStorage, localStorage];
		chosen.setItem(key, value);
		other.removeItem(key);
	}

	removeItem(key: string): void {
		sessionStorage.removeItem(key);
		localStorage.removeItem(key);
	}
}

export const sessionStore = new SessionStore();
