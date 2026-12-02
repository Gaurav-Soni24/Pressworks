import { FileStack, LayoutGrid, Package, UserRound } from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';
import { cn } from '@/lib/cn';
import { SiteHeader } from './PublicLayout';

const NAV = [
  { to: '/account', label: 'Overview', icon: LayoutGrid, end: true },
  { to: '/account/orders', label: 'Orders', icon: Package },
  { to: '/account/designs', label: 'Saved designs', icon: FileStack },
  { to: '/account/profile', label: 'Profile', icon: UserRound },
];

/** Customer area: sidebar on desktop, scrollable tab strip on mobile. */
export function AccountLayout() {
  return (
    <div className="min-h-dvh">
      <SiteHeader />
      <div className="container-page flex flex-col gap-6 py-6 lg:flex-row lg:gap-10 lg:py-10">
        <nav aria-label="Account" className="-mx-4 overflow-x-auto px-4 lg:mx-0 lg:w-52 lg:shrink-0 lg:overflow-visible lg:px-0">
          <ul className="flex gap-1 lg:sticky lg:top-24 lg:flex-col">
            {NAV.map(({ to, label, icon: Icon, end }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors',
                      isActive ? 'bg-ink text-paper' : 'text-ink-2 hover:bg-sunken hover:text-ink',
                    )
                  }
                >
                  <Icon className="h-4 w-4" aria-hidden />
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <main id="main" className="min-w-0 flex-1">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
