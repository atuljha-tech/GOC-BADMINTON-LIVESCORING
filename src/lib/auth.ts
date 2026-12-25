import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';

export type UserRole = 'viewer' | 'scorer';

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

export function createSessionToken(username: string, role: UserRole = 'scorer'): string {
  const payload = Buffer.from(
    JSON.stringify({ u: username, role, v: 2 })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function getRoleFromToken(token: string | undefined): UserRole | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('base64url');
  if (!safeEqual(sig, expectedSig)) return null;

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      u?: string;
      role?: UserRole;
      v?: number;
    };
    if (decoded.v === 2) {
      if (decoded.role === 'viewer') return 'viewer';
      if (
        decoded.role === 'scorer' &&
        typeof decoded.u === 'string' &&
        safeEqual(decoded.u, getConfiguredUsername())
      ) {
        return 'scorer';
      }
      return null;
    }
    // Backwards compatibility with v1 scorer tokens
    if (
      decoded.v === 1 &&
      typeof decoded.u === 'string' &&
      safeEqual(decoded.u, getConfiguredUsername())
    ) {
      return 'scorer';
    }
    return null;
  } catch {
    return null;
  }
}

export function getSessionRole(req: NextRequest): UserRole | null {
  const token = req.cookies.get(AUTH_COOKIE_NAME)?.value;
  return getRoleFromToken(token);
}

export function isAuthenticatedRequest(req: NextRequest): boolean {
  return getSessionRole(req) !== null;
}

export function isScorerRequest(req: NextRequest): boolean {
  return getSessionRole(req) === 'scorer';
}

export function unauthorizedResponse() {
  return NextResponse.json(
    { error: 'Authentication required. Please choose Viewer or sign in as Scorer.' },
    { status: 401 }
  );
}

export function forbiddenResponse() {
  return NextResponse.json(
    { error: 'Scorer access required to create, update, or delete data.' },
    { status: 403 }
  );
}

export function requireScorer(req: NextRequest): NextResponse | null {
  const role = getSessionRole(req);
  if (!role) return unauthorizedResponse();
  if (role !== 'scorer') return forbiddenResponse();
  return null;
}
