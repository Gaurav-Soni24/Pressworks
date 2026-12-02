import { useQuery } from '@tanstack/react-query';
import { PackageSearch, Search } from 'lucide-react';
import { useState } from 'react';
import { NavLink, useParams } from 'react-router-dom';
import { DivisionGlyph } from '@/components/shared/Brand';
import { PageHeader } from '@/components/shared/PageHeader';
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

  return (
    <div className="container-page py-8 sm:py-10">
      <PageHeader
        eyebrow={current ? 'Division' : 'Catalogue'}
        title={current?.name ?? 'All products'}
        description={current?.tagline ?? 'Every product is configured by size, material and quantity — priced the moment you change anything.'}
        actions={
          <div className="w-full sm:w-64">
            <Input prefix={<Search className="h-4 w-4" />} placeholder="Search products" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search products" />
          </div>
        }
      />

      <nav aria-label="Divisions" className="-mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        <DivisionLink to="/shop" end label="All" />
        {divisions.data?.map((d) => (
          <DivisionLink key={d.key} to={`/shop/${d.key}`} label={d.name} glyph={d.key} count={d.productCount} />
        ))}
      </nav>

      <p className="mb-5 font-mono text-2xs text-muted" aria-live="polite">
        {products.data ? `${products.data.length} ${products.data.length === 1 ? 'product' : 'products'}${debounced ? ` matching “${debounced}”` : ''}` : ' '}
      </p>

      {products.error ? (
        <ErrorState error={products.error} onRetry={products.refetch} />
      ) : products.isLoading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => <ProductCardSkeleton key={i} />)}
        </div>
      ) : products.data.length === 0 ? (
        <EmptyState icon={PackageSearch} title="No products match" description={debounced ? `Nothing found for “${debounced}”.` : 'This division has no products yet.'} />
      ) : (
        <div className={cn('grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 transition-opacity', products.isFetching && 'opacity-70')}>
          {products.data.map((p) => <ProductCard key={p._id} product={p} shot={work.byProduct.get(p._id)} />)}
        </div>
      )}
    </div>
  );
}

function DivisionLink({ to, label, glyph, count, end }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cn(
          'flex min-h-10 shrink-0 items-center gap-2 rounded-md border px-3 py-1.5 text-[13px] sm:min-h-9 font-medium whitespace-nowrap transition-colors',
          isActive ? 'border-ink bg-ink text-paper' : 'border-line-strong bg-white text-ink-2 hover:text-ink',
        )
      }
    >
      {glyph && <DivisionGlyph divisionKey={glyph} className="h-4 w-4" />}
      {label}
      {count !== undefined && <span className="num opacity-60">{count}</span>}
    </NavLink>
  );
}
