import { ArrowRight, FileText, RotateCcw } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, Table, TD, TH, THead, TR } from '@/components/ui';
import { StageBadge } from '@/components/shared/Pipeline';
import { date, dims, money, number } from '@/lib/format';
import { canReorder, isPaid } from '../lib';

function RowActions({ order, actions, size = 'xs' }) {
  return (
    <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
      {order.stage === 'quote' && !isPaid(order) && (
        <Button as={Link} to={`/checkout/${order._id}`} size={size} variant="primary">
          Pay now
        </Button>
      )}
      {isPaid(order) && (
        <Button size={size} variant="ghost" icon={FileText} loading={actions.downloadingId === order._id} onClick={() => actions.downloadInvoice(order)}>
          Invoice
        </Button>
      )}
      {canReorder(order) && (
        <Button size={size} variant="secondary" icon={RotateCcw} loading={actions.reorderingId === order._id} onClick={() => actions.reorder(order._id)}>
          Reorder
        </Button>
      )}
    </div>
  );
}

/** Orders as a table on desktop and as stacked cards on phones. */
export function OrderRows({ orders, actions }) {
  const navigate = useNavigate();
  return (
    <>
      <div className="hidden md:block">
        <Table>
          <THead>
            <tr>
              <TH>Order</TH>
              <TH>Product</TH>
              <TH>Status</TH>
              <TH align="right">Total</TH>
              <TH align="right">
                <span className="sr-only">Actions</span>
              </TH>
            </tr>
          </THead>
          <tbody>
            {orders.map((order) => (
              <TR key={order._id} onClick={() => navigate(`/account/orders/${order._id}`)}>
                <TD>
                  <Link to={`/account/orders/${order._id}`} className="font-mono text-[13px] font-medium text-ink hover:text-accent-ink" onClick={(e) => e.stopPropagation()}>
                    {order.orderNumber}
                  </Link>
                  <p className="text-xs text-muted">{date(order.createdAt)}</p>
                </TD>
                <TD>
                  <p className="font-medium text-ink">{order.productSnapshot?.name}</p>
                  <p className="num text-xs text-muted">
                    {number(order.configuration?.quantity)} × {dims(order.configuration)} · {order.configuration?.materialLabel}
                  </p>
                </TD>
                <TD>
                  <StageBadge stage={order.stage} />
                </TD>
                <TD align="right" className="num font-medium">
                  {money(order.pricing?.total, order.pricing?.currency)}
                </TD>
                <TD align="right">
                  <RowActions order={order} actions={actions} />
                </TD>
              </TR>
            ))}
          </tbody>
        </Table>
      </div>

      <ul className="divide-y divide-line md:hidden">
        {orders.map((order) => (
          <li key={order._id} className="px-4 py-4">
            <Link to={`/account/orders/${order._id}`} className="block">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-mono text-[13px] font-medium text-ink">{order.orderNumber}</p>
                  <p className="mt-0.5 truncate text-sm font-medium">{order.productSnapshot?.name}</p>
                  <p className="num text-xs text-muted">
                    {number(order.configuration?.quantity)} units · {date(order.createdAt)}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <StageBadge stage={order.stage} />
                  <span className="num text-sm font-semibold">{money(order.pricing?.total, order.pricing?.currency)}</span>
                </div>
              </div>
            </Link>
            <div className="mt-3 flex items-center justify-between">
              <Link to={`/account/orders/${order._id}`} className="inline-flex min-h-10 items-center gap-1 pr-2 text-sm font-medium text-ink-2">
                View <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <RowActions order={order} actions={actions} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
