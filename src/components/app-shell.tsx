'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BarChart3,
  Building2,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Recycle,
  ScanLine,
  Settings,
  UserCircle2,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { Membership, Profile } from '@/lib/types';

const WORKSPACE_NAV = [
  { href: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { href: '/scan', label: 'AI Scanner', icon: ScanLine },
  { href: '/reloop', label: 'ReLoop Market', icon: Recycle },
  { href: '/ops', label: 'Operations', icon: BarChart3 },
  { href: '/settings', label: 'Settings', icon: Settings },
];

interface AppShellProps {
  children: React.ReactNode;
  authenticated: boolean;
  configured: boolean;
  profile: Profile | null;
  memberships: Membership[];
  activeOrgId: string | null;
}

export function AppShell({
  children,
  authenticated,
  configured,
  profile,
  memberships,
  activeOrgId,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [switchingOrg, setSwitchingOrg] = useState(false);

  const activeMembership = memberships.find((m) => m.orgId === activeOrgId) ?? memberships[0] ?? null;

  async function handleSelectOrg(nextOrgId: string | null) {
    if (!nextOrgId || nextOrgId === activeOrgId) return;
    setSwitchingOrg(true);
    try {
      await fetch('/api/workspace/select', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orgId: nextOrgId }),
      });
      router.refresh();
    } finally {
      setSwitchingOrg(false);
    }
  }

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between gap-6 bg-[#0f2419] p-4 text-[#f4f2ec]">
      <div className="flex flex-col gap-6">
        <Link
          href="/"
          className="group flex items-center gap-2.5 rounded-md px-2 py-1.5 font-semibold tracking-tight text-[#f4f2ec] transition-colors hover:bg-white/[0.06]"
        >
          <span className="grid size-8 place-items-center rounded-md bg-[var(--acid-lime)] text-[#11240a] shadow-xs transition-transform duration-150 group-hover:scale-105">
            <Recycle className="size-4" />
          </span>
          <div className="flex flex-col">
            <span className="text-sm leading-none">WasteOS</span>
            <span className="mt-0.5 font-mono text-[10px] font-normal text-[#9ab0a2]">
              Circular Ledger
            </span>
          </div>
        </Link>

        <div className="flex flex-col gap-1.5">
          <span className="px-2.5 font-mono text-[10px] uppercase tracking-widest text-[#7d9586]">
            Workspace
          </span>
          <nav className="flex flex-col gap-1" aria-label="Workspace navigation">
            {WORKSPACE_NAV.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    'flex items-center justify-between rounded-md border-l-2 px-3 py-2 text-sm transition-colors duration-150',
                    active
                      ? 'border-[var(--acid-lime)] bg-white/[0.1] font-medium text-[#f4f2ec] shadow-2xs'
                      : 'border-transparent text-[#b8c8be] hover:bg-white/[0.05] hover:text-[#f4f2ec]'
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className={cn('size-4', active ? 'text-[var(--acid-lime)]' : 'text-[#8ea697]')} />
                    <span>{item.label}</span>
                  </span>
                  {active && <span className="size-1.5 rounded-full bg-[var(--acid-lime)]" />}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      <div className="flex flex-col gap-2 rounded-md border border-white/10 bg-white/[0.04] p-3 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="font-medium text-[#f4f2ec]">Supabase Auth</span>
          <Badge
            variant="outline"
            className={
              configured
                ? 'border-[var(--acid-lime)]/40 bg-[var(--acid-lime)]/15 text-[var(--acid-lime)]'
                : 'border-white/20 text-[#b8c8be]'
            }
          >
            {configured ? 'Ready' : 'Setup needed'}
          </Badge>
        </div>
        <p className="leading-relaxed text-[#9eb3a6]">
          {authenticated
            ? 'Session verified via server-side auth and RLS.'
            : 'Sign in on /login to load organization records.'}
        </p>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop Left Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-[#1f392a] bg-[#0f2419] md:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="fixed inset-0 bg-black/45 backdrop-blur-xs" aria-hidden="true" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 flex w-64 flex-col border-r border-[#1f392a] bg-[#0f2419]">
            <div className="flex justify-end p-2">
              <Button
                variant="ghost"
                size="icon-sm"
                className="text-[#f4f2ec] hover:bg-white/10"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation"
              >
                <X />
              </Button>
            </div>
            <div className="flex-1 overflow-y-auto">{sidebarContent}</div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Workspace Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border/80 bg-card/90 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <Button
              variant="ghost"
              size="icon-sm"
              className="md:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu />
            </Button>

            <div className="flex items-center gap-2 min-w-0">
              <Building2 className="hidden size-4 text-muted-foreground sm:block" />
              {authenticated && memberships.length > 0 ? (
                <Select
                  value={activeMembership?.orgId ?? ''}
                  onValueChange={handleSelectOrg}
                  disabled={switchingOrg}
                >
                  <SelectTrigger className="h-8 w-40 max-w-full truncate sm:w-64 text-xs">
                    <SelectValue placeholder="Select organization" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {memberships.map((m) => (
                        <SelectItem key={m.orgId} value={m.orgId}>
                          {m.organization?.name ?? m.orgId} ({m.role})
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              ) : (
                <span className="truncate text-xs font-medium text-muted-foreground">
                  No active organization
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {authenticated && profile ? (
              <>
                <div className="hidden items-center gap-2 sm:flex">
                  <UserCircle2 className="size-4 text-muted-foreground" />
                  <span className="text-xs font-medium text-foreground">{profile.displayName}</span>
                  {activeMembership && (
                    <Badge variant="secondary" className="text-[11px]">
                      {activeMembership.role}
                    </Badge>
                  )}
                </div>
                <Button variant="outline" size="sm" onClick={handleLogout}>
                  <LogOut data-icon="inline-start" />
                  <span className="hidden sm:inline">Sign out</span>
                </Button>
              </>
            ) : (
              <Button render={<Link href="/login" />} size="sm">
                <LogIn data-icon="inline-start" />
                <span>Sign in</span>
              </Button>
            )}
          </div>
        </header>

        <main className="mx-auto w-full min-w-0 max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
