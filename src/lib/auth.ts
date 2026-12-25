import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';

export const AUTH_COOKIE_NAME = 'goc_auth_session';
export const AUTH_COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 year (one-time sign-in)

function getConfiguredUsername(): string {
  return process.env.GOC_ADMIN_USERNAME || 'godsofbadminton';
}

function getConfiguredPassword(): string {
  return process.env.GOC_ADMIN_PASSWORD || 'admin';
}

function getSigningSecret(): string {
  return (
    process.env.GOC_AUTH_SECRET ||
    crypto
      .createHash('sha256')
      .update(`goc-badminton-auth-v1:${getConfiguredUsername()}:${getConfiguredPassword()}`)
      .digest('hex')
  );
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyCredentials(username: string, password: string): boolean {
  const expectedUser = getConfiguredUsername();
  const expectedPass = getConfiguredPassword();
  return safeEqual(username.trim(), expectedUser) && safeEqual(password, expectedPass);
}

export function createSessionToken(username: string): string {
  const payload = Buffer.from(
    JSON.stringify({ u: username, v: 1 })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  if (!payload || !sig) return false;

  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('base64url');
  if (!safeEqual(sig, expectedSig)) return false;

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      u?: string;
      v?: number;
    };
    return decoded.v === 1 && typeof decoded.u === 'string' && safeEqual(decoded.u, getConfiguredUsername());
  } catch {
    return false;
  }
}

export function isAuthenticatedRequest(req: NextRequest): boolean {
  const token = req.cookies.get(AUTH_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export function unauthorizedResponse() {
  return NextResponse.json(
    { error: 'Authentication required. Please sign in to access GOC Sports.' },
    { status: 401 }
  );
}
