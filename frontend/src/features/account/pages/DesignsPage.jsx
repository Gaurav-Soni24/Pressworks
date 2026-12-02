import { extractVariables } from '@pressworks/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileStack, MoreHorizontal, PenLine, ShoppingBag, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArtworkPreview } from '@/components/shared/Artwork';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge, Button, ConfirmDialog, DropdownMenu, EmptyState, ErrorState, Pagination, Panel, Skeleton, Tabs, useToast } from '@/components/ui';
import { dims, number, relative } from '@/lib/format';
import { keys } from '@/lib/queryClient';
import { designApi } from '@/services';
import { prettyKey } from '../lib';

const TABS = [
  { value: '', label: 'All designs' },
  { value: 'approved', label: 'Approved' },
  { value: 'draft', label: 'Drafts' },
];

function DesignCard({ design, onOrder, ordering, onDelete }) {
  const navigate = useNavigate();
  const product = design.product;
  const variables = extractVariables(design.elements);
  const editHref = product ? `/design/${product.slug}?designId=${design._id}` : null;

  return (
    <article className="group flex flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-card transition-shadow hover:shadow-pop">
      <div className="relative grid aspect-[4/3] place-items-center bg-sunken p-6">
        <ArtworkPreview design={design} cornerRadiusMm={product?.print?.cornerRadiusMm ?? 0} className="max-h-full w-full" title={design.name} />
        <div className="absolute top-3 left-3">
          <Badge tone={design.status === 'approved' ? 'success' : 'neutral'} dot>
            {design.status === 'approved' ? 'Approved' : 'Draft'}
          </Badge>
        </div>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold" title={design.name}>
              {design.name}
            </h3>
            <p className="truncate text-xs text-muted">
              {product?.division?.name ?? 'Product'} · {product?.name ?? 'Unavailable'}
            </p>
          </div>
          <DropdownMenu
            trigger={({ toggle, ...aria }) => (
              <Button variant="ghost" size="icon-sm" onClick={toggle} aria-label={`Actions for ${design.name}`} {...aria}>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            )}
            items={[
              editHref && { label: 'Edit design', icon: PenLine, onSelect: () => navigate(editHref) },
              { label: 'Delete', icon: Trash2, danger: true, onSelect: () => onDelete(design) },
            ]}
          />
        </div>

        <dl className="num mt-3 grid grid-cols-3 gap-2 border-t border-line pt-3 text-xs">
          <div>
            <dt className="eyebrow">Size</dt>
            <dd className="mt-0.5 text-ink-2">{dims(design)}</dd>
          </div>
          <div>
            <dt className="eyebrow">Material</dt>
            <dd className="mt-0.5 truncate text-ink-2">{prettyKey(design.materialKey)}</dd>
          </div>
          <div>
            <dt className="eyebrow">Qty</dt>
            <dd className="mt-0.5 text-ink-2">{design.quantity ? number(design.quantity) : '—'}</dd>
          </div>
        </dl>
        <p className="mt-2 text-xs text-muted">
          {design.elements.length} elements{variables.length > 0 && <> · variable fields {variables.map((v) => `{{${v}}}`).join(', ')}</>} · edited {relative(design.updatedAt)}
        </p>

        <div className="mt-4 flex gap-2 pt-1">
          {product &&
            (variables.length ? (
              <Button as={Link} to={`/products/${product.slug}`} size="sm" variant="primary" icon={ShoppingBag} className="flex-1 justify-center">
                Order with CSV
              </Button>
            ) : (
              <Button size="sm" variant="primary" icon={ShoppingBag} className="flex-1 justify-center" loading={ordering} onClick={() => onOrder(design)}>
                Order again
              </Button>
            ))}
          {editHref && (
            <Button as={Link} to={editHref} size="sm" icon={PenLine}>
              Edit
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}

export default function DesignsPage() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') ?? '';
  const page = Number(params.get('page') ?? 1);
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [toDelete, setToDelete] = useState(null);

  const filters = { page, limit: 9, ...(status && { status }) };
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: keys.designs(filters),
    queryFn: () => designApi.list(filters),
    placeholderData: (prev) => prev,
  });

  const order = useMutation({
    mutationFn: (design) => designApi.order(design._id),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      navigate(`/checkout/${created._id}`);
    },
    onError: (err) => toast.error('Could not start the order', err.message),
  });

  const remove = useMutation({
    mutationFn: (design) => designApi.remove(design._id),
    onSuccess: () => {
      toast.success('Design deleted');
      setToDelete(null);
      queryClient.invalidateQueries({ queryKey: ['designs'] });
      queryClient.invalidateQueries({ queryKey: keys.dashboard });
    },
    onError: (err) => toast.error('Could not delete design', err.message),
  });

  return (
    <>
      <PageHeader
        title="Saved designs"
        description="Approved artwork is stored against your account — reorder it without redesigning."
        actions={
          <Button as={Link} to="/shop" variant="primary">
            New design
          </Button>
        }
      />
      <Tabs
        label="Filter designs"
        items={TABS}
        value={status}
        onChange={(value) => setParams(value ? { status: value } : {})}
        className="mb-6"
      />
      {isLoading ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3" role="status" aria-label="Loading designs">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-80" />
          ))}
        </div>
      ) : isError ? (
        <Panel>
          <ErrorState error={error} onRetry={refetch} />
        </Panel>
      ) : !data.items.length ? (
        <Panel>
          <EmptyState
            icon={FileStack}
            title={status === 'approved' ? 'No approved designs yet' : status === 'draft' ? 'No drafts' : 'No saved designs yet'}
            description="Designs you create in the online designer are saved here. Approving a proof marks the artwork as approved for one-click reorders."
            action={
              <Button as={Link} to="/shop" variant="primary">
                Start designing
              </Button>
            }
          />
        </Panel>
      ) : (
        <>
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {data.items.map((design) => (
              <DesignCard
                key={design._id}
                design={design}
                ordering={order.isPending && order.variables?._id === design._id}
                onOrder={(d) => order.mutate(d)}
                onDelete={setToDelete}
              />
            ))}
          </div>
          <Pagination
            meta={data.meta}
            className="mt-6 border-0"
            onPage={(p) => setParams({ ...(status && { status }), ...(p > 1 && { page: String(p) }) })}
          />
        </>
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        onConfirm={() => remove.mutate(toDelete)}
        loading={remove.isPending}
        tone="danger"
        title="Delete this design?"
        confirmLabel="Delete design"
      >
        <p className="text-sm text-ink-2">
          “{toDelete?.name}” will be removed from your saved designs. Orders already placed keep their approved proof.
        </p>
      </ConfirmDialog>
    </>
  );
}
