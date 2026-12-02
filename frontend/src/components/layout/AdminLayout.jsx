import { Archive, BarChart3, Boxes, Images, KanbanSquare, LogOut, Menu, Store, Users, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Logo } from '@/components/shared/Brand';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/cn';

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
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center px-5">
        <Logo inverted to="/admin" />
      </div>
      <p className="px-5 pb-2 font-mono text-2xs tracking-[0.14em] text-paper/40 uppercase">Production console</p>
      <nav className="flex-1 space-y-0.5 px-3" aria-label="Admin">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                isActive ? 'bg-paper/10 text-paper' : 'text-paper/60 hover:bg-paper/5 hover:text-paper',
              )
            }
          >
            <Icon className="h-4 w-4" aria-hidden />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="space-y-1 border-t border-paper/10 p-3">
        <Link to="/" className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-paper/60 hover:bg-paper/5 hover:text-paper">
          <Store className="h-4 w-4" aria-hidden />
          View storefront
        </Link>
        <button
          type="button"
          onClick={async () => {
            await logout();
            navigate('/');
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
  const [open, setOpen] = useState(false);
  const location = useLocation();
  useEffect(() => setOpen(false), [location.pathname]);

  return (
    <div className="min-h-dvh lg:pl-64">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 bg-ink lg:block">
        <SidebarContent />
      </aside>

      <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-ink bg-ink px-4 lg:hidden">
        <Logo inverted to="/admin" />
        <button type="button" onClick={() => setOpen(true)} className="rounded-md p-2 text-paper" aria-label="Open navigation">
          <Menu className="h-5 w-5" />
        </button>
      </div>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 animate-fade-in bg-ink/50" onClick={() => setOpen(false)} aria-hidden />
          <aside className="absolute inset-y-0 left-0 w-72 animate-rise bg-ink">
            <button type="button" onClick={() => setOpen(false)} className="absolute top-4 right-3 rounded-md p-2 text-paper/70" aria-label="Close navigation">
              <X className="h-5 w-5" />
            </button>
            <SidebarContent />
          </aside>
        </div>
      )}

      <main id="main" className="px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
        <div className="mx-auto max-w-7xl">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
