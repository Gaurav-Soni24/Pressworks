import { LayoutDashboard, LogOut, Menu, User, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Button, DropdownMenu } from '@/components/ui';
import { Logo } from '@/components/shared/Brand';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/cn';

const NAV = [
  { to: '/shop', label: 'Products' },
  { to: '/gallery', label: 'Work' },
  { to: '/#calculator', label: 'Price calculator' },
];

function AccountMenu() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <DropdownMenu
      trigger={({ toggle, ...aria }) => (
        <button
          type="button"
          onClick={toggle}
          {...aria}
          className="flex items-center gap-2 rounded-md py-1 pr-2 pl-1 text-sm font-medium text-ink hover:bg-sunken"
        >
          <span className="grid h-7 w-7 place-items-center rounded-md bg-ink font-display text-xs text-paper">{user.name.slice(0, 1).toUpperCase()}</span>
          <span className="hidden max-w-32 truncate sm:inline">{user.name.split(' ')[0]}</span>
        </button>
      )}
      items={[
        isAdmin && { label: 'Production console', icon: LayoutDashboard, onSelect: () => navigate('/admin') },
        { label: 'My dashboard', icon: User, onSelect: () => navigate('/account') },
        { divider: true, key: 'd1' },
        {
          label: 'Sign out',
          icon: LogOut,
          onSelect: async () => {
            await logout();
            navigate('/');
          },
        },
      ]}
    />
  );
}

export function SiteHeader() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const location = useLocation();

  useEffect(() => setOpen(false), [location.pathname, location.hash]);

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/90 backdrop-blur-md">
      <div className="container-page flex h-16 items-center justify-between gap-3 sm:gap-6">
        <div className="flex min-w-0 items-center gap-10">
          <Logo />
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn('rounded-md px-3 py-2 text-sm font-medium transition-colors', isActive && !item.to.includes('#') ? 'text-ink' : 'text-ink-2 hover:text-ink')
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          {user ? (
            <AccountMenu />
          ) : (
            <>
              <Button as={Link} to="/login" variant="ghost" size="sm" className="hidden sm:inline-flex">
                Sign in
              </Button>
              <Button as={Link} to="/shop" variant="primary" size="sm">
                <span className="sm:hidden">Order</span>
                <span className="hidden sm:inline">Start an order</span>
              </Button>
            </>
          )}
          <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setOpen((o) => !o)} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open}>
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>
      {open && (
        <nav className="animate-fade-in border-t border-line bg-paper md:hidden" aria-label="Mobile">
          <div className="container-page flex flex-col py-3">
            {NAV.map((item) => (
              <Link key={item.to} to={item.to} className="rounded-md px-2 py-3 text-[15px] font-medium text-ink hover:bg-sunken">
                {item.label}
              </Link>
            ))}
            {!user && (
              <Link to="/login" className="rounded-md px-2 py-3 text-[15px] font-medium text-ink hover:bg-sunken">
                Sign in
              </Link>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-line">
      <div className="container-page grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="lg:col-span-2">
          <Logo />
          <p className="mt-4 max-w-sm text-sm text-muted">
            Six print divisions, one platform. Configure, design, proof and order — then reorder in a click.
          </p>
        </div>
        <div>
          <p className="eyebrow mb-3">Shop</p>
          <ul className="space-y-2 text-sm text-ink-2">
            <li><Link to="/shop/labels-stickers" className="hover:text-ink">Labels & stickers</Link></li>
            <li><Link to="/shop/race-numbers" className="hover:text-ink">Race numbers</Link></li>
            <li><Link to="/shop/trophies" className="hover:text-ink">Trophies</Link></li>
            <li><Link to="/gallery" className="hover:text-ink">Recent work</Link></li>
          </ul>
        </div>
        <div>
          <p className="eyebrow mb-3">Studio</p>
          <ul className="space-y-2 text-sm text-ink-2">
            <li>Unit 6, Foundry Yard, Leeds</li>
            <li>Mon–Fri · 8:00–17:30</li>
            <li><Link to="/account" className="hover:text-ink">Your account</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line">
        <p className="container-page py-5 font-mono text-2xs tracking-wider text-faint uppercase">© 2026 Pressworks · Built for the Digital Heroes selection brief</p>
      </div>
    </footer>
  );
}

export function PublicLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-ink focus:px-3 focus:py-2 focus:text-paper">
        Skip to content
      </a>
      <SiteHeader />
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  );
}
