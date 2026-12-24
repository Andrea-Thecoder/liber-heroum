import { supabaseGateway } from './supabase.js';

export interface Credentials {
	identifier: string;
	password: string;
	remember: boolean;
}

export interface Registration {
	username: string;
	email: string;
	firstName: string;
	lastName: string;
	password: string;
}

export interface PasswordChange {
	currentPassword: string;
	password: string;
	logoutOthers: boolean;
}

export type LoginOutcome = 'signed-in' | 'email-not-verified';

export interface AccessGateway {
	login(credentials: Credentials): Promise<LoginOutcome>;
	register(registration: Registration): Promise<void>;
	resendVerification(email: string): Promise<void>;
	verifyEmail(token: string): Promise<void>;
	requestPasswordReset(email: string): Promise<void>;
	resetPassword(token: string, password: string): Promise<void>;
	changePassword(change: PasswordChange): Promise<void>;
	confirmPassword(password: string): Promise<void>;
	changeEmail(email: string): Promise<void>;
	resendEmailChange(email: string): Promise<void>;
	confirmEmailChange(token: string): Promise<string | null>;
}

export const access: AccessGateway = supabaseGateway;
