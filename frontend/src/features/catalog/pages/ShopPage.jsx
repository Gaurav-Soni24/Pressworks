import { useQuery } from '@tanstack/react-query';
import { ArrowRight, PackageSearch, Search } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, useParams } from 'react-router-dom';
import { RegMark, Reveal } from '@/components/shared/Editorial';
import { EmptyState, ErrorState, Input } from '@/components/ui';
import { useDebounce } from '@/hooks/useDebounce';
import { cn } from '@/lib/cn';
import { keys } from '@/lib/queryClient';
import { catalogApi } from '@/services';
import { ProductCard, ProductCardSkeleton } from '../components/ProductCard';
import { useWorkImages } from '../hooks/useWorkImages';

export default function ShopPage() {
  const { division } = useParams();
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search.trim(), 250);
  const divisions = useQuery({ queryKey: keys.divisions, queryFn: catalogApi.divisions });
  const filters = { division, search: debounced || undefined };
  const products = useQuery({ queryKey: keys.products(filters), queryFn: () => catalogApi.products(filters), placeholderData: (prev) => prev });
  const current = divisions.data?.find((d) => d.key === division);
  const work = useWorkImages();
  const list = products.data ?? [];
  // The first product leads the page as a wide feature when the list is unfiltered by search.
  const [lead, ...rest] = !debounced && list.length > 2 ? list : [null, ...list];

  return (
    <div className="container-page pt-6 pb-8 sm:pt-8">
      <div className="flex items-center justify-between gap-4 border-b border-ink pb-3 font-mono text-2xs tracking-[0.14em] text-muted uppercase">
        <span>
          <span className="text-ink">Catalogue</span> — {current ? current.name : 'All divisions'}
        </span>
        <span className="num" aria-live="polite">
          {products.data ? `${list.length} ${list.length === 1 ? 'product' : 'products'}` : '—'}
        </span>
      </div>

      <header className="grid gap-8 pt-10 pb-10 lg:grid-cols-12 lg:items-end lg:pt-14">
        <div className="lg:col-span-8">
          <h1 className="text-display-1 font-semibold">
            {current ? current.name : 'The catalogue'}
            <span className="text-accent">.</span>
          </h1>
          <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-ink-2">
            {current?.tagline ?? 'Every product is configured by size, material and quantity — and priced the moment you change anything.'}
          </p>
        </div>
        <div className="lg:col-span-4">
          <Input
            prefix={<Search className="h-4 w-4" />}
            placeholder="Search products"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search products"
            type="search"
          />
        </div>
      </header>

      <nav aria-label="Divisions" className="-mx-4 mb-12 overflow-x-auto border-y border-line px-4 sm:mx-0 sm:px-0">
        <ul className="flex min-w-max gap-7">
          <DivisionLink to="/shop" end label="All" index={0} />
          {divisions.data?.map((d, i) => (
            <DivisionLink key={d.key} to={`/shop/${d.key}`} label={d.name} count={d.productCount} index={i + 1} />
          ))}
        </ul>
      </nav>

      {products.error ? (
        <ErrorState error={products.error} onRetry={products.refetch} />
      ) : products.isLoading ? (
        <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => <ProductCardSkeleton key={i} />)}
        </div>
      ) : list.length === 0 ? (
        <EmptyState icon={PackageSearch} title="No products match" description={debounced ? `Nothing found for “${debounced}”.` : 'This division has no products yet.'} />
      ) : (
        <div className={cn('transition-opacity duration-200', products.isFetching && 'opacity-60')}>
          {lead && (
            <div className="mb-14">
              <ProductCard product={lead} shot={work.byProduct.get(lead._id)} index={0} featured />
            </div>
          )}
          <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {rest.map((p, i) => (
              <Reveal key={p._id} delay={(i % 3) * 70}>
                <ProductCard product={p} shot={work.byProduct.get(p._id)} index={i + (lead ? 1 : 0)} />
              </Reveal>
            ))}
            {rest.length % 3 !== 0 && <BespokeTile />}
          </div>
        </div>
      )}
    </div>
  );
}

function DivisionLink({ to, label, count, end, index }) {
  return (
    <li>
      <NavLink
        to={to}
        end={end}
        className={({ isActive }) =>
          cn(
            'relative flex items-baseline gap-2 py-4 text-sm font-medium whitespace-nowrap transition-colors',
            "after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:origin-left after:bg-accent after:transition-transform after:duration-300 after:content-['']",
            isActive ? 'text-ink after:scale-x-100' : 'text-ink-2 after:scale-x-0 hover:text-ink hover:after:scale-x-100',
          )
        }
      >
        <span className="num font-mono text-[10px] text-faint">{String(index).padStart(2, '0')}</span>
        {label}
        {count !== undefined && <sup className="num font-mono text-[10px] text-muted">{count}</sup>}
      </NavLink>
    </li>
  );
}

/** Fills the last row: an invitation for work outside the catalogue. */
function BespokeTile() {
  return (
    <Link to="/#calculator" className="group surface-ink flex min-h-80 flex-col justify-between p-6 sm:p-8">
      <RegMark className="h-6 w-6 text-accent" />
      <div>
        <p className="font-mono text-2xs tracking-[0.14em] text-on-ink-muted uppercase">Not listed?</p>
        <p className="mt-3 font-display text-3xl leading-tight font-semibold tracking-tight">Every size is a custom size.</p>
        <p className="mt-3 max-w-xs text-sm text-on-ink-muted">Price any dimension, material and run length in seconds — no quote request needed.</p>
        <span className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-on-ink">
          Open the calculator <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
        </span>
      </div>
    </Link>
  );
}
