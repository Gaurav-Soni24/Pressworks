import { Archive, BarChart3, Boxes, Images, KanbanSquare, LogOut, Menu, Store, Users, X } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Logo } from '@/components/shared/Brand';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/cn';
import { keys } from '@/lib/queryClient';
import { adminApi } from '@/services';
import { PageTransition } from './PublicLayout';

const NAV = [
  { to: '/admin', label: 'Overview', icon: BarChart3, end: true },
  { to: '/admin/jobs', label: 'Production', icon: KanbanSquare },
  { to: '/admin/archive', label: 'Archive', icon: Archive },
  { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/admin/products', label: 'Products & templates', icon: Boxes },
  { to: '/admin/gallery', label: 'Gallery', icon: Images },
];

function SidebarContent() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  // Live queue depth next to "Production" — shares the cache with the pipeline strip.
  const { data } = useQuery({ queryKey: keys.admin.reports(), queryFn: () => adminApi.reports(), staleTime: 30_000 });
  const p = data?.pipeline;
  const badges = p ? { '/admin/jobs': ['order', 'artwork', 'proof', 'production'].reduce((n, s) => n + (p[s] ?? 0), 0) } : {};
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center px-5">
        <Logo inverted to="/admin" />
      </div>
      <p className="mx-5 mb-3 border-b border-ink-line pb-3 font-mono text-2xs tracking-[0.14em] text-on-ink-muted uppercase">Production console</p>
      <nav className="flex-1 space-y-0.5 px-3" aria-label="Admin">
        {NAV.map(({ to, label, icon: Icon, end }, i) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cn(
                'relative flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors',
                "before:absolute before:inset-y-2 before:-left-3 before:w-0.5 before:bg-accent before:transition-opacity before:content-['']",
                isActive ? 'bg-ink-3 text-on-ink before:opacity-100' : 'text-on-ink-muted before:opacity-0 hover:bg-ink-3/60 hover:text-on-ink',
              )
            }
          >
            <span className="num w-4 font-mono text-[10px] text-on-ink-muted/60">{String(i + 1).padStart(2, '0')}</span>
            <Icon className="h-4 w-4" aria-hidden />
            <span className="flex-1">{label}</span>
            {badges[to] > 0 && <span className="num rounded-sm bg-accent px-1.5 py-0.5 font-mono text-[10px] leading-none text-white">{badges[to]}</span>}
          </NavLink>
        ))}
      </nav>
      <div className="space-y-1 border-t border-ink-line p-3">
        <Link to="/" className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-paper/60 hover:bg-paper/5 hover:text-paper">
          <Store className="h-4 w-4" aria-hidden />
          View storefront
        </Link>
        <button
          type="button"
          onClick={async () => {
            navigate('/', { replace: true });
            await logout();
          }}
          className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm text-paper/60 hover:bg-paper/5 hover:text-paper"
        >
          <LogOut className="h-4 w-4 shrink-0" aria-hidden />
          <span className="shrink-0 whitespace-nowrap">Sign out</span>
          <span className="ml-auto min-w-0 truncate text-xs text-paper/40">{user?.email}</span>
        </button>
      </div>
    </div>
  );
}

export function AdminLayout() {
  const location = useLocation();
  // Drawer state is tied to one location, so navigating closes it without an effect.
  const [openAt, setOpenAt] = useState(null);
  const open = openAt === location.key;
  const setOpen = (value) => setOpenAt(value ? location.key : null);

  return (
    <div className="min-h-dvh lg:pl-64">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 bg-ink lg:block">
        <SidebarContent />
      </aside>

      <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-ink bg-ink px-4 lg:hidden">
        <Logo inverted to="/admin" />
        <button type="button" onClick={() => setOpen(true)} className="-mr-2 grid h-11 w-11 place-items-center rounded-md text-paper" aria-label="Open navigation">
          <Menu className="h-5 w-5" />
        </button>
      </div>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 animate-fade-in bg-ink/50" onClick={() => setOpen(false)} aria-hidden />
          <aside className="absolute inset-y-0 left-0 w-72 animate-rise bg-ink">
            <button type="button" onClick={() => setOpen(false)} className="absolute top-2.5 right-2 grid h-11 w-11 place-items-center rounded-md text-paper/70" aria-label="Close navigation">
              <X className="h-5 w-5" />
            </button>
            <SidebarContent />
          </aside>
        </div>
      )}

      <main id="main" className="px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
        <div className="mx-auto max-w-7xl">
          <PageTransition>
            <Outlet />
          </PageTransition>
        </div>
      </main>
    </div>
  );
}
