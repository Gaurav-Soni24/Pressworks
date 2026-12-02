import { STAGES, STAGE_LABELS } from '@pressworks/shared';
import { useQuery } from '@tanstack/react-query';
import { Package } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button, EmptyState, ErrorState, Pagination, Panel, SkeletonRows, Tabs } from '@/components/ui';
import { keys } from '@/lib/queryClient';
import { orderApi } from '@/services';
import { OrderRows } from '../components/OrderRows';
import { useOrderActions } from '../hooks/useOrderActions';

const TABS = [{ value: '', label: 'All' }, ...STAGES.map((s) => ({ value: s, label: STAGE_LABELS[s] }))];

export default function OrdersPage() {
  const [params, setParams] = useSearchParams();
  const stage = params.get('stage') ?? '';
  const page = Number(params.get('page') ?? 1);
  const actions = useOrderActions();

  const filters = { page, limit: 10, ...(stage && { stage }) };
  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: keys.orders(filters),
    queryFn: () => orderApi.list(filters),
    placeholderData: (prev) => prev,
  });

  const update = (next) => {
    const merged = { stage, page: String(page), ...next };
    // Keep the URL clean: omit empty filters and the default first page.
    setParams(Object.fromEntries(Object.entries(merged).filter(([key, v]) => v && !(key === 'page' && v === '1'))));
  };

  return (
    <>
      <PageHeader
        title="Orders"
        description="Every job you have placed, its current stage, proofs and invoices."
        actions={
          <Button as={Link} to="/shop" variant="primary">
            New order
          </Button>
        }
      />
      <Panel className="overflow-hidden">
        <Tabs label="Filter by stage" items={TABS} value={stage} onChange={(value) => update({ stage: value, page: '1' })} className="px-3" />
        {isLoading ? (
          <SkeletonRows rows={6} className="p-4" />
        ) : isError ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : !data.items.length ? (
          <EmptyState
            icon={Package}
            title={stage ? `No orders in ${STAGE_LABELS[stage]}` : 'No orders yet'}
            description={stage ? 'Try another stage, or view all orders.' : 'Configure a product, design it in the browser and approve a proof — your orders will appear here.'}
            action={
              <Button as={Link} to="/shop" variant="primary">
                Browse products
              </Button>
            }
          />
        ) : (
          <div className={isFetching ? 'opacity-70 transition-opacity' : 'transition-opacity'}>
            <OrderRows orders={data.items} actions={actions} />
            <Pagination meta={data.meta} onPage={(p) => update({ page: String(p) })} />
          </div>
        )}
      </Panel>
    </>
  );
}
