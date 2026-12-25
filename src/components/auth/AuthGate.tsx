'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import Image from 'next/image';
import { Eye, EyeOff, Lock, LogIn, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

interface AuthContextValue {
  authenticated: boolean;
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
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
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
        const data = (await res.json()) as { authenticated?: boolean };
        setStatus(data.authenticated ? 'authenticated' : 'unauthenticated');
      })
      .catch(() => {
        if (active) setStatus('unauthenticated');
      });
    return () => {
      active = false;
    };
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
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
      const data = (await res.json()) as { authenticated?: boolean; error?: string };
      if (!res.ok || !data.authenticated) {
        setError(data.error || 'Invalid username or password.');
        return;
      }
      setPassword('');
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
      setStatus('unauthenticated');
    }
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

  if (status === 'unauthenticated') {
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
                PROTECTED ACCESS
              </Badge>
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase leading-none pt-1">
                GOC <span className="text-[#C9F34B]">Sports</span>
              </h1>
              <p className="text-xs sm:text-sm text-white/80 font-medium">
                Sign in once to unlock live scoring, tournaments &amp; match controls.
              </p>
            </div>
          </div>

          {/* Form */}
          <form onSubmit={handleLogin} className="p-6 sm:p-7 space-y-4">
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
                placeholder="Enter username"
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
                  placeholder="Enter password"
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
              <span>{submitting ? 'Signing In...' : 'Sign In'}</span>
            </Button>

            <p className="flex items-center justify-center gap-1.5 text-[11px] font-semibold text-[#17182C]/55 pt-1 text-center">
              <Lock className="w-3 h-3 shrink-0" />
              <span>One-time sign-in keeps this device unlocked securely.</span>
            </p>
          </form>
        </div>
      </div>
    );
  }

  return (
    <AuthContext.Provider value={{ authenticated: true, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
