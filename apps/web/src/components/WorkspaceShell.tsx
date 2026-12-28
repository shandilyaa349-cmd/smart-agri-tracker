'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronUp, LogOut, Menu, Settings } from 'lucide-react';
import { useApp } from '@/components/Providers';

export interface WorkspaceTab {
  id: string;
  label: string;
  icon: React.ReactNode;
}

export function WorkspaceShell({
  title,
  subtitle,
  roleTag,
  tabs,
  activeTab,
  onTabChange,
  children,
}: {
  title: string;
  subtitle: string;
  roleTag: string;
  tabs: WorkspaceTab[];
  activeTab: string;
  onTabChange: (id: string) => void;
  children: React.ReactNode;
}) {
  const { user, logout } = useApp();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const activeLabel = tabs.find((t) => t.id === activeTab)?.label ?? tabs[0]?.label ?? '';

  return (
    <div className="container">
      <div className="workspace-layout">
        <div>
          <div className="workspace-mobile-bar">
            <button
              type="button"
              className="btn btn-secondary"
              style={{ width: '100%', justifyContent: 'space-between' }}
              aria-expanded={mobileNavOpen}
              onClick={() => setMobileNavOpen((v) => !v)}
            >
              <span className="row-wrap">
                <Menu size={16} aria-hidden="true" />
                <span>{roleTag}: {activeLabel}</span>
              </span>
              {mobileNavOpen ? <ChevronUp size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />}
            </button>
          </div>

          <aside className={`workspace-sidebar ${mobileNavOpen ? 'open' : ''}`} aria-label={`${roleTag} workspace navigation`}>
            <div className="stack-sm" style={{ padding: '4px 10px 12px', borderBottom: '1px solid var(--border)', marginBottom: 8 }}>
              <span className="badge badge-info" style={{ alignSelf: 'flex-start' }}>{roleTag}</span>
              {user ? (
                <div style={{ fontSize: '0.86rem', minWidth: 0 }}>
                  <strong style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user.full_name}</strong>
                  <div
                    className="subtle"
                    title={user.email}
                    style={{
                      fontSize: '0.78rem',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {user.email}
                  </div>
                </div>
              ) : null}
            </div>

            <div className="workspace-nav-title">Sections</div>
            <div className="stack-sm" style={{ gap: 2 }}>
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  className={`workspace-nav-btn ${activeTab === tab.id ? 'active' : ''}`}
                  aria-current={activeTab === tab.id ? 'page' : undefined}
                  onClick={() => {
                    onTabChange(tab.id);
                    setMobileNavOpen(false);
                  }}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>

            <div className="workspace-nav-title" style={{ marginTop: 14 }}>Quick Switch</div>
            <div className="stack-sm" style={{ gap: 2 }}>
              <Link href="/farmer" className="workspace-nav-btn">Farmer</Link>
              <Link href="/buyer" className="workspace-nav-btn">Buyer</Link>
              <Link href="/fpo" className="workspace-nav-btn">FPO</Link>
              <Link href="/trade" className="workspace-nav-btn">Trade &amp; Orders</Link>
              <Link href="/intelligence" className="workspace-nav-btn">Intelligence</Link>
              <Link href="/partners" className="workspace-nav-btn">Partners</Link>
              <Link href="/admin" className="workspace-nav-btn">Admin</Link>
              <Link href="/settings" className="workspace-nav-btn">
                <Settings size={15} aria-hidden="true" />
                <span>Settings</span>
              </Link>
              {user ? (
                <button
                  type="button"
                  className="workspace-nav-btn"
                  style={{ color: 'var(--danger-ink)' }}
                  onClick={() => void logout()}
                >
                  <LogOut size={15} aria-hidden="true" />
                  <span>Sign out</span>
                </button>
              ) : null}
            </div>
          </aside>
        </div>

        <div className="stack-lg" style={{ minWidth: 0 }}>
          <header style={{ borderBottom: '1px solid var(--border)', paddingBottom: 16 }}>
            <p className="eyebrow">{roleTag} Workspace</p>
            <h1 className="page-title" style={{ marginBottom: 6 }}>{title}</h1>
            <p className="muted" style={{ margin: 0 }}>{subtitle}</p>
          </header>
          {children}
        </div>
      </div>
    </div>
  );
}
