import { NextResponse } from 'next/server';
import {
  AUTH_COOKIE_MAX_AGE,
  AUTH_COOKIE_NAME,
  createSessionToken,
} from '@/lib/auth';

export async function POST() {
  const token = createSessionToken('viewer', 'viewer');
  const res = NextResponse.json({ authenticated: true, role: 'viewer' });
  res.cookies.set(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure: process.env.NODE_ENV === 'production',
    maxAge: AUTH_COOKIE_MAX_AGE,
  });
  return res;
}
