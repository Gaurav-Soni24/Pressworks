import { FileStack, LayoutGrid, Package, UserRound } from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/cn';
import { PageTransition, SiteHeader } from './PublicLayout';

const NAV = [
  { to: '/account', label: 'Overview', icon: LayoutGrid, end: true },
  { to: '/account/orders', label: 'Orders', icon: Package },
  { to: '/account/designs', label: 'Saved designs', icon: FileStack },
  { to: '/account/profile', label: 'Profile', icon: UserRound },
];

/** Customer area: sidebar on desktop, scrollable tab strip on mobile. */
export function AccountLayout() {
  const { user } = useAuth();
  return (
    <div className="min-h-dvh">
      <SiteHeader />
      <div className="container-page pt-6 sm:pt-8">
        <p className="flex items-center justify-between gap-4 border-b border-ink pb-3 font-mono text-2xs tracking-[0.14em] text-muted uppercase">
          <span>
            <span className="text-ink">Your studio</span> — {user?.name}
            {user?.company ? ` · ${user.company}` : ''}
          </span>
          <span className="hidden sm:inline">Customer account</span>
        </p>
      </div>
      <div className="container-page flex flex-col gap-8 pt-2 pb-16 lg:flex-row lg:gap-12 lg:pt-10">
        <nav aria-label="Account" className="-mx-4 overflow-x-auto border-b border-line px-4 lg:mx-0 lg:w-52 lg:shrink-0 lg:overflow-visible lg:border-0 lg:px-0">
          <ol className="flex min-w-max gap-6 lg:sticky lg:top-24 lg:min-w-0 lg:flex-col lg:gap-0">
            {NAV.map(({ to, label, icon: Icon, end }, i) => (
              <li key={to} className="lg:border-b lg:border-line lg:first:border-t">
                <NavLink
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    cn(
                      'group relative flex items-center gap-3 py-3.5 text-sm font-medium whitespace-nowrap transition-colors lg:py-3',
                      "after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:bg-accent after:content-[''] lg:after:inset-x-auto lg:after:inset-y-2 lg:after:-left-4 lg:after:h-auto lg:after:w-0.5",
                      isActive ? 'text-ink after:opacity-100' : 'text-ink-2 after:opacity-0 hover:text-ink',
                    )
                  }
                >
                  <span className="num hidden font-mono text-[10px] text-faint lg:inline">0{i + 1}</span>
                  <Icon className="h-4 w-4 lg:hidden" aria-hidden />
                  {label}
                </NavLink>
              </li>
            ))}
          </ol>
        </nav>
        <main id="main" className="min-w-0 flex-1">
          <PageTransition>
            <Outlet />
          </PageTransition>
        </main>
      </div>
    </div>
  );
}
