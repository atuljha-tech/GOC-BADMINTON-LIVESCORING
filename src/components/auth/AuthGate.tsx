'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import Image from 'next/image';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

export type UserRole = 'viewer' | 'scorer';

interface AuthContextValue {
  authenticated: boolean;
  role: UserRole;
  isScorer: boolean;
  switchToScorerLogin: () => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthGate');
  }
  return ctx;
}

export function AuthGate({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<'checking' | 'unauthenticated' | 'authenticated'>('checking');
  const [role, setRole] = useState<UserRole | null>(null);
  const [mode, setMode] = useState<'choose' | 'scorer_login'>('choose');

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [enteringViewer, setEnteringViewer] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/auth/session', { cache: 'no-store' })
      .then(async (res) => {
        if (!active) return;
        if (!res.ok) {
          setStatus('unauthenticated');
          return;
        }
        const data = (await res.json()) as { authenticated?: boolean; role?: UserRole | null };
        if (data.authenticated && (data.role === 'viewer' || data.role === 'scorer')) {
          setRole(data.role);
          setStatus('authenticated');
        } else {
          setRole(null);
          setStatus('unauthenticated');
        }
      })
      .catch(() => {
        if (active) setStatus('unauthenticated');
      });
    return () => {
      active = false;
    };
  }, []);

  const handleEnterAsViewer = async () => {
    setError('');
    try {
      setEnteringViewer(true);
      const res = await fetch('/api/auth/viewer', { method: 'POST' });
      const data = (await res.json()) as { authenticated?: boolean; role?: UserRole; error?: string };
      if (!res.ok || !data.authenticated) {
        setError(data.error || 'Could not enter viewer mode. Please try again.');
        return;
      }
      setRole('viewer');
      setStatus('authenticated');
    } catch {
      setError('Unable to reach server. Please try again.');
    } finally {
      setEnteringViewer(false);
    }
  };

  const handleScorerLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password) {
      setError('Please enter both username and password.');
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = (await res.json()) as { authenticated?: boolean; role?: UserRole; error?: string };
      if (!res.ok || !data.authenticated) {
        setError(data.error || 'Invalid username or password.');
        return;
      }
      setPassword('');
      setRole('scorer');
      setStatus('authenticated');
    } catch {
      setError('Unable to reach server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const logout = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      setUsername('');
      setPassword('');
      setError('');
      setMode('choose');
      setRole(null);
      setStatus('unauthenticated');
    }
  }, []);

  const switchToScorerLogin = useCallback(() => {
    setError('');
    setPassword('');
    setMode('scorer_login');
    setRole(null);
    setStatus('unauthenticated');
  }, []);

  if (status === 'checking') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F2E8] p-4">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="w-16 h-16 rounded-full overflow-hidden border-4 border-[#2638C7]/20 shadow-lg animate-pulse">
            <Image
              src="/goc-logo.jpg"
              alt="GOC Sports Logo"
              width={64}
              height={64}
              className="w-full h-full object-cover"
              priority
            />
          </div>
          <p className="font-display text-xl font-extrabold uppercase tracking-wide text-[#17182C]/70">
            Loading GOC Sports...
          </p>
        </div>
      </div>
    );
  }

  if (status === 'unauthenticated' || !role) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F2E8] px-4 py-8">
        <div className="w-full max-w-md rounded-[32px] overflow-hidden border-2 border-[#17182C]/10 shadow-2xl bg-white">
          {/* Header Banner */}
          <div className="bg-[#2638C7] text-white court-grid-bg p-6 sm:p-7 text-center space-y-3">
            <div className="mx-auto w-16 h-16 rounded-full overflow-hidden border-3 border-[#C9F34B] shadow-md bg-[#17182C]">
              <Image
                src="/goc-logo.jpg"
                alt="GOC Badminton Tournament Logo"
                width={64}
                height={64}
                className="w-full h-full object-cover"
                priority
              />
            </div>
            <div className="space-y-1">
              <Badge variant="lime" className="mx-auto">
                <ShieldCheck className="w-3.5 h-3.5" />
                {mode === 'choose' ? 'SELECT ACCESS MODE' : 'SCORER SIGN IN'}
              </Badge>
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase leading-none pt-1">
                GOC <span className="text-[#C9F34B]">Sports</span>
              </h1>
              <p className="text-xs sm:text-sm text-white/80 font-medium">
                {mode === 'choose'
                  ? 'Choose how you want to continue to live scores & tournaments.'
                  : 'Sign in once to create, score, edit, and manage matches.'}
              </p>
            </div>
          </div>

          {mode === 'choose' ? (
            <div className="p-5 sm:p-7 space-y-3.5">
              {/* Option 1: Normal Viewer */}
              <button
                type="button"
                disabled={enteringViewer}
                onClick={() => void handleEnterAsViewer()}
                className="w-full text-left rounded-[24px] p-4 sm:p-5 bg-[#F5F2E8] hover:bg-[#E6E1F6] border-2 border-[#17182C]/10 hover:border-[#2638C7] transition-all cursor-pointer disabled:opacity-60 group"
              >
                <div className="flex items-start gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-[#C9F34B] text-[#17182C] flex items-center justify-center shrink-0 border border-[#17182C]/10">
                    <Eye className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-display text-2xl font-extrabold uppercase text-[#17182C] leading-none">
                        Normal Viewer
                      </span>
                      <Badge variant="lime" className="text-[10px] py-0.5 px-2">
                        READ-ONLY
                      </Badge>
                    </div>
                    <p className="mt-1.5 text-xs text-[#17182C]/70 font-medium leading-relaxed">
                      {enteringViewer
                        ? 'Opening live scores...'
                        : 'Watch live scores, points tables, leaderboards & match history. No password required.'}
                    </p>
                  </div>
                </div>
              </button>

              {/* Option 2: Scorer */}
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setMode('scorer_login');
                }}
                className="w-full text-left rounded-[24px] p-4 sm:p-5 bg-[#17182C] hover:bg-[#222442] text-white border-2 border-[#17182C] transition-all cursor-pointer group"
              >
                <div className="flex items-start gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-[#F16C50] text-white flex items-center justify-center shrink-0">
                    <UserCheck className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-display text-2xl font-extrabold uppercase text-white leading-none">
                        Scorer
                      </span>
                      <Badge variant="coral" className="text-[10px] py-0.5 px-2">
                        <Lock className="w-3 h-3" />
                        PASSWORD
                      </Badge>
                    </div>
                    <p className="mt-1.5 text-xs text-white/75 font-medium leading-relaxed">
                      Create, score, update &amp; delete tournaments and matches. Full organiser access.
                    </p>
                  </div>
                </div>
              </button>

              {error && (
                <div
                  role="alert"
                  className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs font-bold text-red-700"
                >
                  {error}
                </div>
              )}

              <p className="flex items-center justify-center gap-1.5 text-[11px] font-semibold text-[#17182C]/55 pt-1 text-center">
                <Lock className="w-3 h-3 shrink-0" />
                <span>Only scorers can create, edit, or delete matches.</span>
              </p>
            </div>
          ) : (
            <form onSubmit={handleScorerLogin} className="p-5 sm:p-7 space-y-4">
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setMode('choose');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#2638C7] hover:underline cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Viewer / Scorer Options</span>
              </button>

              <div>
                <label
                  htmlFor="goc-username"
                  className="block text-xs font-extrabold uppercase tracking-wider text-[#17182C]/70 mb-1.5"
                >
                  Username
                </label>
                <input
                  id="goc-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter scorer username"
                  className="w-full rounded-2xl bg-[#F5F2E8] border-2 border-[#17182C]/10 focus:border-[#2638C7] focus:outline-none px-4 py-3 text-sm font-bold text-[#17182C]"
                />
              </div>

              <div>
                <label
                  htmlFor="goc-password"
                  className="block text-xs font-extrabold uppercase tracking-wider text-[#17182C]/70 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="goc-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter scorer password"
                    className="w-full rounded-2xl bg-[#F5F2E8] border-2 border-[#17182C]/10 focus:border-[#2638C7] focus:outline-none pl-4 pr-11 py-3 text-sm font-bold text-[#17182C]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#17182C]/50 hover:text-[#17182C] cursor-pointer p-1"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs font-bold text-red-700"
                >
                  {error}
                </div>
              )}

              <Button type="submit" variant="primary" size="lg" fullWidth disabled={submitting}>
                <LogIn className="w-4 h-4" />
                <span>{submitting ? 'Signing In...' : 'Sign In as Scorer'}</span>
              </Button>

              <p className="flex items-center justify-center gap-1.5 text-[11px] font-semibold text-[#17182C]/55 pt-1 text-center">
                <Lock className="w-3 h-3 shrink-0" />
                <span>One-time sign-in keeps scorer access unlocked on this device.</span>
              </p>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <AuthContext.Provider
      value={{
        authenticated: true,
        role,
        isScorer: role === 'scorer',
        switchToScorerLogin,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
