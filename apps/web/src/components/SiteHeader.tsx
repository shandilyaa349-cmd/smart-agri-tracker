'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, Moon, Sun, UserCheck, X } from 'lucide-react';
import { useApp } from '@/components/Providers';
import { LOCALE_OPTIONS, type LocaleCode } from '@/lib/i18n';

function resolveWorkspaceHref(roles: string[] | undefined): string {
  if (!roles || roles.length === 0) return '/farmer';
  if (roles.includes('admin') || roles.includes('moderator')) return '/admin';
  if (roles.includes('fpo_manager')) return '/fpo';
  if (roles.includes('buyer')) return '/buyer';
  return '/farmer';
}

export function SiteHeader() {
  const pathname = usePathname();
  const { user, theme, toggleTheme, locale, setLocale, t, apiConfigured, apiConfigReason } = useApp();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const navItems = [
    { href: '/catalog', label: t.navCatalog },
    { href: '/demands', label: t.navDemands },
    { href: '/suppliers', label: t.navSuppliers },
    { href: '/lanes/in-ae', label: t.navLanes },
    { href: '/intelligence', label: t.navIntelligence },
    { href: '/about', label: t.navAbout },
  ];

  const workspaceHref = resolveWorkspaceHref(user?.roles);

  return (
    <>
      <div className="facilitator-strip">
        <div className="container facilitator-strip-inner">
          <span>{t.facilitatorBanner}</span>
        </div>
      </div>

      {!apiConfigured ? (
        <div className="callout callout-warn" role="status" style={{ borderRadius: 0, borderInline: 0 }}>
          <div className="container">
            <strong>API Configuration Notice:</strong> {apiConfigReason} Set{' '}
            <code>NEXT_PUBLIC_API_BASE_URL</code> to your HTTPS backend before live marketplace use.
          </div>
        </div>
      ) : null}

      <header className="site-header">
        <div className="container header-inner">
          <Link href="/" className="brand-link" aria-label="Farmer-to-World home" onClick={() => setDrawerOpen(false)}>
            <img src="/assets/brand-mark.svg" alt="" width={36} height={36} />
            <span>
              <span className="brand-name">Farmer-to-World</span>
              <span className="brand-tag">{t.brandTag}</span>
            </span>
          </Link>

          <nav className="header-nav" aria-label="Primary navigation">
            {navItems.map((item) => {
              const active = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href.split('/')[1] ? `/${item.href.split('/')[1]}` : item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="nav-link"
                  aria-current={active ? 'page' : undefined}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="header-actions">
            <label htmlFor="locale-switcher" className="skip-link">Language</label>
            <select
              id="locale-switcher"
              className="locale-select"
              aria-label="Select language"
              title="Select language (EN / HI / MR / AR)"
              value={locale}
              onChange={(e) => setLocale(e.target.value as LocaleCode)}
            >
              {LOCALE_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              className="icon-btn"
              onClick={toggleTheme}
              aria-label={theme === 'light' ? 'Switch to Analyst Dark mode' : 'Switch to Mist Light mode'}
              title={theme === 'light' ? t.darkMode : t.lightMode}
            >
              {theme === 'light' ? <Moon size={16} aria-hidden="true" /> : <Sun size={16} aria-hidden="true" />}
            </button>

            <div className="header-auth-desktop">
              {user ? (
                <>
                  <Link href={workspaceHref} className="btn btn-primary btn-sm">
                    <UserCheck size={15} aria-hidden="true" />
                    {t.navWorkspace}
                  </Link>
                </>
              ) : (
                <>
                  <Link href="/auth/login" className="btn btn-secondary btn-sm">{t.navSignIn}</Link>
                  <Link href="/auth/register" className="btn btn-primary btn-sm">{t.navRegister}</Link>
                </>
              )}
            </div>

            <button
              type="button"
              className="icon-btn mobile-menu-btn"
              aria-expanded={drawerOpen}
              aria-controls="mobile-nav-drawer"
              aria-label={drawerOpen ? 'Close navigation menu' : 'Open navigation menu'}
              onClick={() => setDrawerOpen((v) => !v)}
            >
              {drawerOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
            </button>
          </div>
        </div>

        <nav id="mobile-nav-drawer" className={`mobile-drawer ${drawerOpen ? 'open' : ''}`} aria-label="Mobile navigation">
          <div className="mobile-drawer-links">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="nav-link"
                onClick={() => setDrawerOpen(false)}
              >
                {item.label}
              </Link>
            ))}
            <hr className="divider" />
            <Link href="/trade" className="nav-link" onClick={() => setDrawerOpen(false)}>Trade &amp; Orders</Link>
            <Link href="/partners" className="nav-link" onClick={() => setDrawerOpen(false)}>Service Partners</Link>
            <Link href="/settings" className="nav-link" onClick={() => setDrawerOpen(false)}>Settings</Link>
            <div className="btn-row" style={{ marginTop: 8 }}>
              {user ? (
                <Link href={workspaceHref} className="btn btn-primary" style={{ flex: 1 }} onClick={() => setDrawerOpen(false)}>
                  Open {t.navWorkspace}
                </Link>
              ) : (
                <>
                  <Link href="/auth/login" className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setDrawerOpen(false)}>
                    {t.navSignIn}
                  </Link>
                  <Link href="/auth/register" className="btn btn-primary" style={{ flex: 1 }} onClick={() => setDrawerOpen(false)}>
                    {t.navRegister}
                  </Link>
                </>
              )}
            </div>
          </div>
        </nav>
      </header>
    </>
  );
}
