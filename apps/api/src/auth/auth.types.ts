import type { Request } from 'express';

export const AUTH_COOKIE = 'token';
export const SESSION_SECONDS = 8 * 60 * 60;

export interface AuthUser {
  id: number;
  email: string;
}

export type AuthRequest = Request & { user: AuthUser };
