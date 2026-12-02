import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  UsersRound,
  Briefcase,
  KanbanSquare,
  FileText,
  FileSignature,
  Sparkles,
  LogOut,
  Building2,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const NAV = {
  OWNER: [
    { section: 'Work', items: [
      { name: 'Dashboard', path: '/', icon: LayoutDashboard },
      { name: 'Projects', path: '/projects', icon: Briefcase },
      { name: 'Tasks', path: '/tasks', icon: KanbanSquare },
    ] },
    { section: 'Sales', items: [
      { name: 'Clients', path: '/clients', icon: Users },
      { name: 'Proposals', path: '/proposals', icon: FileSignature },
      { name: 'Proposal writer', path: '/ai-generator', icon: Sparkles },
    ] },
    { section: 'Billing', items: [
      { name: 'Invoices', path: '/invoices', icon: FileText },
    ] },
    { section: 'Agency', items: [
      { name: 'Settings', path: '/settings/agency', icon: Building2 },
      { name: 'Team', path: '/settings/team', icon: UsersRound },
    ] },
  ],
  ADMIN: [
    { section: 'Sales', items: [
      { name: 'Clients', path: '/clients', icon: Users },
      { name: 'Proposals', path: '/proposals', icon: FileSignature },
      { name: 'Proposal writer', path: '/ai-generator', icon: Sparkles },
    ] },
  ],
  MEMBER: [
    { section: 'My work', items: [
      { name: 'Tasks', path: '/tasks', icon: KanbanSquare },
      { name: 'Projects', path: '/projects', icon: Briefcase },
    ] },
  ],
  CLIENT: [
    { section: 'Portal', items: [
      { name: 'Overview', path: '/', icon: LayoutDashboard },
      { name: 'Projects', path: '/projects', icon: Briefcase },
      { name: 'Invoices', path: '/invoices', icon: FileText },
    ] },
  ],
};

const ROLE_LABEL = { OWNER: 'Owner', ADMIN: 'Sales', MEMBER: 'Staff', CLIENT: 'Client portal' };

export default function Sidebar() {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const role = user?.role?.replace(/^ROLE_/, '').toUpperCase();
  const isClient = role === 'CLIENT';
  const groups = NAV[role] || [];

  return (
    <aside className="z-50 flex w-full shrink-0 flex-col border-b border-border bg-surface text-ink md:sticky md:top-0 md:h-dvh md:w-60 md:border-r md:border-b-0">
      <div className="flex items-center justify-between gap-3 px-4 py-3 md:px-5 md:py-5">
        <div className="flex min-w-0 items-center gap-3">
          <div className={`flex size-9 shrink-0 items-center justify-center rounded-lg text-white shadow-card ${isClient ? 'bg-forest' : 'bg-brass'}`}>
            <Building2 className="size-[18px]" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="truncate font-display text-[15px] leading-tight font-semibold text-ink">{user?.agencyName || 'Agency Suite'}</p>
            <p className="text-[11px] text-ink-muted">{ROLE_LABEL[role] || 'Workspace'}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen((open) => !open)}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
          aria-controls="main-nav"
          className="rounded-md p-2 text-ink-muted hover:bg-ink/5 md:hidden"
        >
          {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>

      <div className={`${mobileOpen ? 'flex' : 'hidden'} min-h-0 flex-1 flex-col md:flex`}>
        <nav id="main-nav" aria-label="Main navigation" className="flex-1 space-y-5 overflow-y-auto px-3 pb-4">
          {groups.map((group) => (
            <div key={group.section}>
              <p className="px-2 pb-1.5 text-[11px] font-semibold tracking-wider text-ink-faint uppercase">{group.section}</p>
              <ul className="space-y-0.5">
                {group.items.map(({ name, path, icon: Icon }) => (
                  <li key={path}>
                    <NavLink
                      to={path}
                      end={path === '/'}
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-2.5 rounded-md px-2 py-2 text-sm font-medium transition-colors duration-150 ${
                          isActive
                            ? isClient ? 'bg-forest-soft text-forest' : 'bg-brass-soft text-brass-dark'
                            : 'text-ink-muted hover:bg-ink/5 hover:text-ink'
                        }`
                      }
                    >
                      <Icon className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      {name}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <div className="border-t border-border p-3">
          <div className="flex items-center gap-2.5 rounded-md px-2 py-1.5">
            <div className={`flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${isClient ? 'bg-forest-soft text-forest' : 'bg-brass-soft text-brass-dark'}`}>
              {user?.name?.[0]?.toUpperCase() || 'U'}
            </div>
            <div className="min-w-0 flex-1 text-xs">
              <p className="truncate font-semibold text-ink">{user?.name}</p>
              <p className="truncate text-ink-muted">{user?.email}</p>
            </div>
            <button
              type="button"
              onClick={logout}
              aria-label="Sign out"
              title="Sign out"
              className="rounded-md p-2 text-ink-muted transition-colors hover:bg-rust-soft hover:text-rust"
            >
              <LogOut className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
