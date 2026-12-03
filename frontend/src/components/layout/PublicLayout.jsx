import { ArrowRight, LayoutDashboard, LogOut, Menu, User, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Button, DropdownMenu } from '@/components/ui';
import { Logo } from '@/components/shared/Brand';
import { RegMark } from '@/components/shared/Editorial';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/cn';

const NAV = [
  { to: '/shop', label: 'Products' },
  { to: '/gallery', label: 'Work' },
  { to: '/#calculator', label: 'Pricing' },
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
          className="flex min-h-11 items-center gap-2 rounded-md py-1 pr-2 pl-1 text-sm font-medium text-ink hover:bg-sunken dense:min-h-0"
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
            navigate('/', { replace: true });
            await logout();
          },
        },
      ]}
    />
  );
}

export function SiteHeader() {
  const { user } = useAuth();
  const location = useLocation();
  // The menu belongs to one location: navigating anywhere closes it without an effect.
  const [openAt, setOpenAt] = useState(null);
  const open = openAt === location.key;
  const toggle = () => setOpenAt(open ? null : location.key);

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/85 backdrop-blur-md">
      <div className="container-page flex h-16 items-center justify-between gap-3 sm:gap-6">
        <div className="flex min-w-0 items-center gap-10">
          <Logo />
          <nav className="hidden items-center gap-7 md:flex" aria-label="Main">
            {NAV.map((item, i) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'group relative flex items-baseline gap-1.5 py-2 text-sm font-medium transition-colors',
                    isActive && !item.to.includes('#') ? 'text-ink' : 'text-ink-2 hover:text-ink',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span className="num font-mono text-[10px] text-faint">0{i + 1}</span>
                    {item.label}
                    <span
                      aria-hidden
                      className={cn(
                        'absolute inset-x-0 -bottom-[17px] h-0.5 origin-left bg-accent transition-transform duration-300 ease-out-quart',
                        isActive && !item.to.includes('#') ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100',
                      )}
                    />
                  </>
                )}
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
          <Button variant="ghost" size="icon" className="md:hidden" onClick={toggle} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="mobile-nav">
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>
      {open && (
        <nav id="mobile-nav" className="animate-fade-in border-t border-line bg-paper md:hidden" aria-label="Mobile">
          <ol className="container-page py-2">
            {NAV.map((item, i) => (
              <li key={item.to} className="border-b border-line last:border-0">
                <Link to={item.to} className="flex items-baseline gap-3 py-4 font-display text-2xl font-semibold tracking-tight text-ink">
                  <span className="num font-mono text-2xs font-normal text-faint">0{i + 1}</span>
                  {item.label}
                </Link>
              </li>
            ))}
            {!user && (
              <li>
                <Link to="/login" className="flex items-baseline gap-3 py-4 font-display text-2xl font-semibold tracking-tight text-ink">
                  <span className="num font-mono text-2xs font-normal text-faint">0{NAV.length + 1}</span>
                  Sign in
                </Link>
              </li>
            )}
          </ol>
        </nav>
      )}
    </header>
  );
}

const FOOTER_LINKS = [
  {
    title: 'Shop',
    links: [
      ['Labels & stickers', '/shop/labels-stickers'],
      ['Race & event numbers', '/shop/race-numbers'],
      ['MTB boards', '/shop/mtb-boards'],
      ['Stamps', '/shop/stamps'],
      ['Trophies', '/shop/trophies'],
      ['Laser-cut work', '/shop/laser-cut'],
    ],
  },
  {
    title: 'Studio',
    links: [
      ['Recent work', '/gallery'],
      ['Instant pricing', '/#calculator'],
      ['Your account', '/account'],
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="site-footer surface-ink relative mt-24 overflow-hidden">
      <div className="container-page grid gap-12 pt-16 pb-10 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <Logo inverted />
          <p className="mt-5 max-w-sm text-[15px] leading-relaxed text-on-ink-muted">
            An independent print, engraving and laser studio. Configure to the millimetre, design inside the real print area, approve a proof — then we press.
          </p>
          <Button as={Link} to="/shop" variant="primary" className="mt-7" iconRight={ArrowRight}>
            Start an order
          </Button>
        </div>
        {FOOTER_LINKS.map((col) => (
          <div key={col.title} className="lg:col-span-2">
            <p className="font-mono text-2xs tracking-[0.14em] text-on-ink-muted uppercase">{col.title}</p>
            <ul className="mt-3 text-[15px] dense:mt-4 dense:space-y-2.5 dense:text-sm">
              {col.links.map(([label, to]) => (
                <li key={to}>
                  <Link to={to} className="link-underline inline-block py-2.5 text-on-ink/85 hover:text-on-ink dense:py-0">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div className="lg:col-span-3">
          <p className="font-mono text-2xs tracking-[0.14em] text-on-ink-muted uppercase">Workshop</p>
          <address className="mt-4 space-y-2.5 text-sm text-on-ink/85 not-italic">
            <p>Unit 6, Foundry Yard, Leeds</p>
            <p className="num">Mon–Fri · 08:00–17:30</p>
            <p>Proofs within one working day</p>
          </address>
        </div>
      </div>

      {/* The sign-off: the wordmark set as large as the sheet allows. */}
      <div className="container-page relative" aria-hidden>
        <p className="font-display text-[clamp(3.25rem,15.5vw,15rem)] leading-[0.8] font-semibold tracking-[-0.055em] whitespace-nowrap text-on-ink select-none">
          Pressworks<span className="text-accent">.</span>
        </p>
      </div>

      <div className="mt-8 border-t border-ink-line">
        <div className="container-page flex flex-col gap-2 py-5 font-mono text-2xs tracking-wider text-on-ink-muted uppercase sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 Pressworks · Built for the Digital Heroes selection brief</p>
          <p className="num flex items-center gap-2">
            <RegMark className="h-3.5 w-3.5" /> K100 · 300 dpi · 3 mm bleed
          </p>
        </div>
      </div>
    </footer>
  );
}

/** Each route enters with a short rise; keyed by path so it plays on navigation only. */
export function PageTransition({ children }) {
  const { pathname } = useLocation();
  return (
    <div key={pathname} className="animate-page-in">
      {children}
    </div>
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
        <PageTransition>
          <Outlet />
        </PageTransition>
      </main>
      <SiteFooter />
    </div>
  );
}
