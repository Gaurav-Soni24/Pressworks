import { calculatePrice } from '@pressworks/shared';
import { useQuery } from '@tanstack/react-query';
import { Boxes, Pencil, Plus, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { DivisionGlyph } from '@/components/shared/Brand';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge, Button, EmptyState, ErrorState, Input, Panel, Select, SkeletonRows, Table, Tabs, TD, TH, THead, TR } from '@/components/ui';
import { money, number } from '@/lib/format';
import { keys } from '@/lib/queryClient';
import { adminApi } from '@/services';
import { DivisionModal } from '../components/DivisionModal';

/** Sample price at the product's default size, material and quantity. */
function samplePrice(product) {
  try {
    return calculatePrice(product, {
      widthMm: product.sizing.defaultWidthMm,
      heightMm: product.sizing.defaultHeightMm,
      materialKey: product.materials[0]?.key,
      quantity: product.quantity.default,
    });
  } catch {
    return null;
  }
}

function ProductsTab() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [division, setDivision] = useState('');
  const [status, setStatus] = useState('');
  const { data = [], isLoading, error, refetch } = useQuery({ queryKey: keys.admin.products, queryFn: adminApi.products });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.filter(
      (p) =>
        (!q || p.name.toLowerCase().includes(q) || p.slug.includes(q)) &&
        (!division || p.division?.key === division) &&
        (!status || (status === 'active' ? p.isActive : !p.isActive)),
    );
  }, [data, search, division, status]);

  const divisions = useMemo(() => [...new Map(data.filter((p) => p.division).map((p) => [p.division.key, p.division])).values()], [data]);

  if (error) return <ErrorState error={error} onRetry={refetch} />;

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
        <div className="relative min-w-52 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
          <Input size="sm" type="search" placeholder="Search products" aria-label="Search products" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9!" />
        </div>
        <Select size="sm" className="w-44" aria-label="Division" value={division} onChange={(e) => setDivision(e.target.value)}>
          <option value="">All divisions</option>
          {divisions.map((d) => (
            <option key={d.key} value={d.key}>
              {d.name}
            </option>
          ))}
        </Select>
        <Select size="sm" className="w-36" aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Any status</option>
          <option value="active">Live</option>
          <option value="archived">Archived</option>
        </Select>
      </div>

      {isLoading ? (
        <SkeletonRows rows={6} className="p-4" />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Boxes}
          title={data.length ? 'No products match' : 'No products yet'}
          description="Each product is parameter-driven: one record covers every size, material and quantity."
          action={
            <Button as={Link} to="/admin/products/new" variant="primary" icon={Plus}>
              New product
            </Button>
          }
        />
      ) : (
        <>
          <div className="hidden md:block">
            <Table>
              <THead>
                <tr>
                  <TH>Product</TH>
                  <TH>Division</TH>
                  <TH>Size range</TH>
                  <TH>Materials</TH>
                  <TH align="right">Sample unit price</TH>
                  <TH>Status</TH>
                  <TH>
                    <span className="sr-only">Edit</span>
                  </TH>
                </tr>
              </THead>
              <tbody>
                {filtered.map((p) => {
                  const price = samplePrice(p);
                  return (
                    <TR key={p._id} onClick={() => navigate(`/admin/products/${p._id}`)}>
                      <TD>
                        <p className="font-medium">{p.name}</p>
                        <p className="font-mono text-2xs text-muted">/{p.slug}</p>
                      </TD>
                      <TD>
                        <span className="flex items-center gap-2 text-ink-2">
                          <DivisionGlyph divisionKey={p.division?.key} className="h-4 w-4 text-muted" />
                          {p.division?.name}
                        </span>
                      </TD>
                      <TD className="num text-ink-2">
                        {p.sizing.minMm}–{p.sizing.maxMm} mm
                      </TD>
                      <TD className="text-ink-2">{p.materials.length}</TD>
                      <TD align="right">
                        {price && (
                          <>
                            <p className="num font-medium">{money(price.unitGross, price.currency)}</p>
                            <p className="num text-2xs text-muted">
                              at {number(price.quantity)} × {p.sizing.defaultWidthMm}×{p.sizing.defaultHeightMm}
                            </p>
                          </>
                        )}
                      </TD>
                      <TD>
                        <div className="flex flex-wrap gap-1">
                          <Badge tone={p.isActive ? 'success' : 'neutral'} dot>
                            {p.isActive ? 'Live' : 'Archived'}
                          </Badge>
                          {p.supportsVariableData && <Badge tone="info">CSV merge</Badge>}
                        </div>
                      </TD>
                      <TD align="right">
                        <Button as={Link} to={`/admin/products/${p._id}`} size="icon-sm" variant="ghost" aria-label={`Edit ${p.name}`} onClick={(e) => e.stopPropagation()}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                      </TD>
                    </TR>
                  );
                })}
              </tbody>
            </Table>
          </div>
          <ul className="divide-y divide-line md:hidden">
            {filtered.map((p) => {
              const price = samplePrice(p);
              return (
                <li key={p._id}>
                  <Link to={`/admin/products/${p._id}`} className="flex items-center gap-3 px-4 py-3.5 hover:bg-sunken/60">
                    <DivisionGlyph divisionKey={p.division?.key} className="h-5 w-5 shrink-0 text-muted" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{p.name}</p>
                      <p className="truncate text-xs text-muted">
                        {p.division?.name} · {price ? `${money(price.unitGross, price.currency)}/unit` : ''}
                      </p>
                    </div>
                    <Badge tone={p.isActive ? 'success' : 'neutral'}>{p.isActive ? 'Live' : 'Archived'}</Badge>
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </>
  );
}

function DivisionsTab() {
  const [editing, setEditing] = useState(undefined); // undefined = closed, null = new
  const { data = [], isLoading, error, refetch } = useQuery({ queryKey: keys.admin.divisions, queryFn: adminApi.divisions });

  if (error) return <ErrorState error={error} onRetry={refetch} />;
  return (
    <>
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
        <p className="text-[13px] text-muted">Divisions are data, not code — add a new product family without a deploy.</p>
        <Button size="sm" icon={Plus} onClick={() => setEditing(null)}>
          New division
        </Button>
      </div>
      {isLoading ? (
        <SkeletonRows rows={6} className="p-4" />
      ) : (
        <ul className="divide-y divide-line">
          {data.map((d) => (
            <li key={d._id} className="flex items-center gap-4 px-4 py-3.5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md border border-line bg-white text-ink">
                <DivisionGlyph divisionKey={d.key} className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 font-medium">
                  {d.name}
                  <span className="font-mono text-2xs font-normal text-muted">/{d.key}</span>
                  {!d.isActive && <Badge>Hidden</Badge>}
                </p>
                <p className="truncate text-[13px] text-muted">{d.tagline || 'No tagline'}</p>
              </div>
              <span className="num hidden text-[13px] text-muted sm:block">{number(d.productCount)} live products</span>
              <span className="num hidden w-10 text-right font-mono text-2xs text-faint sm:block">#{d.sortOrder}</span>
              <Button size="icon-sm" variant="ghost" onClick={() => setEditing(d)} aria-label={`Edit ${d.name}`}>
                <Pencil className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <DivisionModal open={editing !== undefined} onClose={() => setEditing(undefined)} division={editing ?? undefined} />
    </>
  );
}

export default function ProductsPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'divisions' ? 'divisions' : 'products';
  return (
    <>
      <PageHeader
        eyebrow="Catalogue"
        title="Products & templates"
        description="Parameter-driven products: sizes, materials and quantities are configured, never listed as separate SKUs."
        actions={
          <Button as={Link} to="/admin/products/new" variant="primary" icon={Plus}>
            New product
          </Button>
        }
      />
      <Panel>
        <Tabs
          label="Catalogue sections"
          className="px-3"
          value={tab}
          onChange={(v) => setParams(v === 'divisions' ? { tab: v } : {}, { replace: true })}
          items={[
            { value: 'products', label: 'Products' },
            { value: 'divisions', label: 'Divisions' },
          ]}
        />
        {tab === 'products' ? <ProductsTab /> : <DivisionsTab />}
      </Panel>
    </>
  );
}
