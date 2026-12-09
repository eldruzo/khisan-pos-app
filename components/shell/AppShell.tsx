'use client';
import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { CaretDown, ChartBar, ClipboardText, CashRegister, House, List, SignOut, UserCircle } from '@phosphor-icons/react';
import { useSession, useUsers } from '@/lib/stores';
import { canAccess, logout } from '@/lib/repo/auth';
import { useHasHydrated } from '../providers';
import { Avatar, Skeleton } from '../ui/misc';
import { Drawer } from '../ui/Overlay';
import { cn } from '../ui/cn';
import { Logo } from './Logo';
import { GROUPS, TOP_LINKS, type NavLink } from './nav';

function isActive(path: string, href: string) {
  return href === '/' ? path === '/' : path === href || path.startsWith(href + '/');
}

function NavItem({ link, path, onNavigate, sub }: { link: NavLink; path: string; onNavigate?: () => void; sub?: boolean }) {
  const active = sub ? path === link.href : isActive(path, link.href);
  const I = link.icon;
  return (
    <Link href={link.href} onClick={onNavigate} aria-current={active ? 'page' : undefined}
      className={cn('flex items-center gap-3 rounded-[var(--radius-ctl)] font-medium transition-colors',
        sub ? 'shrink-0 h-9 pl-10 pr-3 text-[0.8125rem]' : 'shrink-0 h-10 px-3 text-sm',
        active ? 'bg-accent-soft text-accent-ink font-semibold' : 'text-muted hover:bg-surface-3/60 hover:text-ink')}>
      {!sub && <I size={20} weight={active ? 'fill' : 'regular'} className="shrink-0" />}
      <span className="truncate">{link.label}</span>
    </Link>
  );
}

function Group({ group, path, onNavigate }: { group: (typeof GROUPS)[number]; path: string; onNavigate?: () => void }) {
  const within = group.base.some((b) => path === b || path.startsWith(b + '/'));
  const [open, setOpen] = useState(within);
  const reduce = useReducedMotion();
  useEffect(() => { if (within) setOpen(true); }, [within]);
  const I = group.icon;
  return (
    <div>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open}
        className={cn('flex shrink-0 h-10 w-full items-center gap-3 rounded-[var(--radius-ctl)] px-3 text-sm font-medium transition-colors cursor-pointer',
          within ? 'text-ink' : 'text-muted hover:bg-surface-3/60 hover:text-ink')}>
        <I size={20} weight={within ? 'fill' : 'regular'} className="shrink-0" />
        <span className="flex-1 text-left">{group.label}</span>
        <CaretDown size={14} className={cn('transition-transform duration-200', open && 'rotate-180')} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={reduce ? false : { opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: reduce ? 0 : 0.2, ease: [0.25, 1, 0.5, 1] }} className="overflow-hidden">
            <div className="flex flex-col gap-0.5 py-1">
              {group.items.map((l) => <NavItem key={l.href} link={l} path={path} onNavigate={onNavigate} sub />)}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function SidebarContent({ path, onNavigate }: { path: string; onNavigate?: () => void }) {
  const session = useSession((s) => s.session)!;
  const user = useUsers((s) => s.items.find((u) => u.id === session.userId));
  const router = useRouter();
  const master = session.role === 'master';
  return (
    <div className="flex h-full flex-col">
      <div className="px-4 pt-5 pb-4"><Logo /></div>
      <Link href="/profil" onClick={onNavigate} className="mx-3 mb-4 flex items-center gap-3 rounded-[var(--radius-panel)] border border-line bg-surface px-3 py-2.5 hover:border-line-strong transition-colors">
        <Avatar name={session.name} src={user?.photo} size={36} />
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">{session.name}</span>
          <span className="block text-xs text-muted">{master ? 'Admin / Master' : 'Kasir'}</span>
        </span>
      </Link>
      <nav aria-label="Navigasi utama" className="flex-1 overflow-y-auto scroll-thin px-3 pb-3 flex flex-col gap-0.5">
        {master && <NavItem link={TOP_LINKS.home} path={path} onNavigate={onNavigate} />}
        <NavItem link={TOP_LINKS.kasir} path={path} onNavigate={onNavigate} />
        {master && <NavItem link={TOP_LINKS.accounting} path={path} onNavigate={onNavigate} />}
        {master && GROUPS.map((g) => <Group key={g.label} group={g} path={path} onNavigate={onNavigate} />)}
        <NavItem link={TOP_LINKS.profil} path={path} onNavigate={onNavigate} />
      </nav>
      <div className="border-t border-line p-3">
        <button type="button" onClick={() => { logout(); router.replace('/login'); }}
          className="flex h-10 w-full items-center gap-3 rounded-[var(--radius-ctl)] px-3 text-sm font-medium text-muted hover:bg-out-soft hover:text-out transition-colors cursor-pointer">
          <SignOut size={20} /> Keluar
        </button>
      </div>
    </div>
  );
}

function BottomTab({ href, label, icon: I, active, onClick }: { href?: string; label: string; icon: typeof House; active: boolean; onClick?: () => void }) {
  const cls = cn('flex flex-1 flex-col items-center justify-center gap-0.5 min-h-14 text-[0.6875rem] font-semibold transition-colors', active ? 'text-accent' : 'text-muted');
  const inner = <><I size={22} weight={active ? 'fill' : 'regular'} />{label}</>;
  return href ? <Link href={href} className={cls} aria-current={active ? 'page' : undefined}>{inner}</Link> : <button type="button" onClick={onClick} className={cn(cls, 'cursor-pointer')}>{inner}</button>;
}

export function AppShell({ children }: { children: ReactNode }) {
  const ready = useHasHydrated();
  const session = useSession((s) => s.session);
  const user = useUsers((s) => s.items.find((u) => u.id === session?.userId));
  const path = usePathname();
  const router = useRouter();
  const [drawer, setDrawer] = useState(false);

  useEffect(() => {
    if (!ready) return;
    if (!session) router.replace('/login');
    else if (!canAccess(session.role, path)) router.replace('/kasir');
  }, [ready, session, path, router]);

  useEffect(() => { setDrawer(false); }, [path]);

  if (!ready || !session || !canAccess(session.role, path)) {
    return (
      <div className="flex min-h-dvh">
        <div className="hidden lg:block w-[248px] border-r border-line bg-surface-2 p-4"><Skeleton className="h-10 w-32" /><Skeleton className="mt-6 h-14" /><Skeleton className="mt-6 h-64" /></div>
        <div className="flex-1 p-6"><Skeleton className="h-8 w-56" /><Skeleton className="mt-3 h-4 w-80" /><Skeleton className="mt-8 h-64" /></div>
      </div>
    );
  }

  const master = session.role === 'master';
  return (
    <div className="min-h-dvh lg:pl-[248px]">
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-[248px] border-r border-line bg-surface-2 lg:block">
        <SidebarContent path={path} />
      </aside>

      <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-surface/95 backdrop-blur px-4 lg:hidden">
        <button type="button" onClick={() => setDrawer(true)} aria-label="Buka menu navigasi" className="-ml-2 flex h-10 w-10 items-center justify-center rounded-[var(--radius-ctl)] text-ink hover:bg-surface-2 cursor-pointer"><List size={24} /></button>
        <Logo compact />
        <Link href="/profil" aria-label="Profil saya"><Avatar name={session.name} src={user?.photo} size={34} /></Link>
      </header>

      <Drawer open={drawer} onClose={() => setDrawer(false)} label="Navigasi">
        <SidebarContent path={path} onNavigate={() => setDrawer(false)} />
      </Drawer>

      <main className={path === '/kasir'
        ? 'print-area w-full'
        : 'print-area mx-auto w-full max-w-[1400px] px-4 pt-6 sm:px-6 lg:px-8 lg:pt-8 pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-10'}>
        {children}
      </main>

      <nav aria-label="Navigasi cepat" className="no-print fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
        {master ? (
          <>
            <BottomTab href="/" label="Beranda" icon={House} active={path === '/'} />
            <BottomTab href="/kasir" label="Kasir" icon={CashRegister} active={path.startsWith('/kasir')} />
            <BottomTab href="/reports/sales" label="Laporan" icon={ChartBar} active={path.startsWith('/reports')} />
            <BottomTab href="/accounting" label="Akuntansi" icon={ClipboardText} active={path.startsWith('/accounting')} />
            <BottomTab label="Menu" icon={List} active={false} onClick={() => setDrawer(true)} />
          </>
        ) : (
          <>
            <BottomTab href="/kasir" label="Kasir" icon={CashRegister} active={path.startsWith('/kasir')} />
            <BottomTab href="/profil" label="Profil" icon={UserCircle} active={path.startsWith('/profil')} />
          </>
        )}
      </nav>
    </div>
  );
}
