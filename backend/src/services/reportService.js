import { STAGES } from '@pressworks/shared';
import { ROLES } from '../constants/index.js';
import { many, one } from '../db/index.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Reports & analytics: totals for orders, revenue and product-family throughput. */
export async function getReport({ from, to }) {
  const end = to ? new Date(to) : new Date();
  const start = from ? new Date(from) : new Date(end.getTime() - 29 * DAY_MS);
  end.setHours(23, 59, 59, 999);
  start.setHours(0, 0, 0, 0);

  // Every money/count aggregate is cast to int: Postgres returns bigint/numeric sums as strings.
  const paidInRange = "payment_status = 'paid' and paid_at between $1 and $2";
  const range = [start, end];

  const [totals, byDivision, daily, pipelineCounts, quotes, people, awaitingFiles] = await Promise.all([
    one(
      `select count(*)::int as orders, coalesce(sum(total), 0)::int as revenue, coalesce(sum(subtotal_net), 0)::int as "revenueNet",
              coalesce(sum(quantity), 0)::int as units, count(reorder_of_id)::int as reorders
         from orders where ${paidInRange}`,
      range,
    ),
    many(
      `select division_key as key, min(division_name) as name, count(*)::int as orders, sum(quantity)::int as units,
              sum(total)::int as revenue, count(*) filter (where stage = 'completed')::int as completed
         from orders where ${paidInRange}
        group by division_key order by revenue desc`,
      range,
    ),
    many(
      `select to_char(paid_at at time zone 'UTC', 'YYYY-MM-DD') as day, sum(total)::int as revenue, count(*)::int as orders
         from orders where ${paidInRange} group by 1 order by 1`,
      range,
    ),
    many("select stage, count(*)::int as count from orders where payment_status = 'paid' group by stage"),
    one("select count(*)::int as count from orders where stage = 'quote'"),
    one(
      `select count(*)::int as customers, count(*) filter (where created_at between $2 and $3)::int as "newCustomers"
         from users where role = $1`,
      [ROLES.CUSTOMER, start, end],
    ),
    one("select count(*)::int as count from orders where stage = 'proof' and files_status = 'ready'"),
  ]);

  // Fill gaps so the chart has a bar for every day in range.
  const dailyMap = new Map(daily.map((d) => [d.day, d]));
  const series = [];
  for (let t = start.getTime(); t <= end.getTime(); t += DAY_MS) {
    const key = new Date(t).toISOString().slice(0, 10);
    series.push({ date: key, revenue: dailyMap.get(key)?.revenue ?? 0, orders: dailyMap.get(key)?.orders ?? 0 });
  }

  const pipeline = Object.fromEntries(STAGES.map((s) => [s, 0]));
  for (const p of pipelineCounts) pipeline[p.stage] = p.count;
  pipeline.quote = quotes.count;
  const { customers, newCustomers } = people;

  const summary = totals;
  return {
    range: { from: start, to: end },
    totals: {
      orders: summary.orders,
      revenue: summary.revenue,
      revenueNet: summary.revenueNet,
      units: summary.units,
      averageOrderValue: summary.orders ? Math.round(summary.revenue / summary.orders) : 0,
      reorderRate: summary.orders ? Math.round((summary.reorders / summary.orders) * 100) : 0,
      customers,
      newCustomers,
      readyForProduction: awaitingFiles.count,
    },
    byDivision,
    daily: series,
    pipeline,
  };
}
