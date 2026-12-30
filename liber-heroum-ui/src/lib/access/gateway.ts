import { supabaseGateway } from './supabase.js';

export interface Credentials {
	identifier: string;
	password: string;
	remember: boolean;
}

export interface RegistrationData {
	username: string;
	email: string;
	firstName: string;
	lastName: string;
}

export interface Registration extends RegistrationData {
	password: string;
}

export interface PasswordChange {
	currentPassword: string;
	password: string;
	logoutOthers: boolean;
}

export type LoginOutcome = 'signed-in' | 'email-not-verified';

export type PasswordOutcome = 'changed' | 'changed-devices-connected';

export interface AccessGateway {
	login(credentials: Credentials): Promise<LoginOutcome>;
	register(registration: Registration): Promise<void>;
	resendVerification(email: string): Promise<void>;
	verifyEmail(token: string): Promise<void>;
	requestPasswordReset(email: string): Promise<void>;
	resetPassword(token: string, password: string): Promise<PasswordOutcome>;
	changePassword(change: PasswordChange): Promise<PasswordOutcome>;
	confirmPassword(password: string): Promise<void>;
}

export const access: AccessGateway = supabaseGateway;
