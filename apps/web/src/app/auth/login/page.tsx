'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LogIn } from 'lucide-react';
import { useApp } from '@/components/Providers';
import { apiRequest, ApiError } from '@/lib/api';
import type { TokenResponse } from '@/lib/types';

export default function LoginPage() {
  const router = useRouter();
  const { setSession } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const tokens = await apiRequest<TokenResponse>('/api/v1/auth/login', {
        method: 'POST',
        auth: false,
        body: { email: email.trim(), password },
      });
      setSession(tokens);
      const roles = tokens.user?.roles ?? [];
      if (roles.includes('admin') || roles.includes('moderator')) router.push('/admin');
      else if (roles.includes('fpo_manager')) router.push('/fpo');
      else if (roles.includes('buyer')) router.push('/buyer');
      else router.push('/farmer');
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Sign in failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="container page-shell">
      <div className="card stack-md" style={{ maxWidth: 460, marginInline: 'auto' }}>
        <header>
          <p className="eyebrow">Account Access</p>
          <h1 className="page-title" style={{ fontSize: '1.8rem' }}>Sign in</h1>
          <p className="muted" style={{ margin: 0 }}>Access your Farmer, FPO, Buyer, Trade, or Admin workspace.</p>
        </header>

        <form onSubmit={handleSubmit} className="form-stack">
          <div className="field">
            <label htmlFor="login-email">Email address</label>
            <input
              id="login-email"
              className="input"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              required
            />
          </div>
          <div className="field">
            <label htmlFor="login-password">Password</label>
            <input
              id="login-password"
              className="input"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {error ? (
            <div className="callout callout-danger" role="alert" style={{ padding: '10px 12px' }}>
              <span>{error}</span>
            </div>
          ) : null}

          <button type="submit" className="btn btn-primary" disabled={loading}>
            <LogIn size={16} aria-hidden="true" />
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <div className="row-between subtle">
          <Link href="/auth/forgot-password">Forgot password?</Link>
          <Link href="/auth/register">Create account</Link>
        </div>
      </div>
    </div>
  );
}
