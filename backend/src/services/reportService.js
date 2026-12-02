import { STAGES } from '@pressworks/shared';
import { PAYMENT_STATUS, ROLES } from '../constants/index.js';
import { Order } from '../models/Order.js';
import { User } from '../models/User.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Reports & analytics: totals for orders, revenue and product-family throughput. */
export async function getReport({ from, to }) {
  const end = to ? new Date(to) : new Date();
  const start = from ? new Date(from) : new Date(end.getTime() - 29 * DAY_MS);
  end.setHours(23, 59, 59, 999);
  start.setHours(0, 0, 0, 0);

  const paidInRange = { 'payment.status': PAYMENT_STATUS.PAID, 'payment.paidAt': { $gte: start, $lte: end } };

  const [totals] = await Order.aggregate([
    { $match: paidInRange },
    {
      $group: {
        _id: null,
        orders: { $sum: 1 },
        revenue: { $sum: '$pricing.total' },
        revenueNet: { $sum: '$pricing.subtotalNet' },
        units: { $sum: '$configuration.quantity' },
        reorders: { $sum: { $cond: [{ $ifNull: ['$reorderOf', false] }, 1, 0] } },
      },
    },
  ]);

  const byDivision = await Order.aggregate([
    { $match: paidInRange },
    {
      $group: {
        _id: '$productSnapshot.divisionKey',
        name: { $first: '$productSnapshot.divisionName' },
        orders: { $sum: 1 },
        units: { $sum: '$configuration.quantity' },
        revenue: { $sum: '$pricing.total' },
        completed: { $sum: { $cond: [{ $eq: ['$stage', 'completed'] }, 1, 0] } },
      },
    },
    { $sort: { revenue: -1 } },
  ]);

  const daily = await Order.aggregate([
    { $match: paidInRange },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$payment.paidAt' } },
        revenue: { $sum: '$pricing.total' },
        orders: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  // Fill gaps so the chart has a bar for every day in range.
  const dailyMap = new Map(daily.map((d) => [d._id, d]));
  const series = [];
  for (let t = start.getTime(); t <= end.getTime(); t += DAY_MS) {
    const key = new Date(t).toISOString().slice(0, 10);
    series.push({ date: key, revenue: dailyMap.get(key)?.revenue ?? 0, orders: dailyMap.get(key)?.orders ?? 0 });
  }

  const pipelineCounts = await Order.aggregate([
    { $match: { 'payment.status': PAYMENT_STATUS.PAID } },
    { $group: { _id: '$stage', count: { $sum: 1 } } },
  ]);
  const pipeline = Object.fromEntries(STAGES.map((s) => [s, 0]));
  for (const p of pipelineCounts) pipeline[p._id] = p.count;
  pipeline.quote = await Order.countDocuments({ stage: 'quote' });

  const [customers, newCustomers, awaitingFiles] = await Promise.all([
    User.countDocuments({ role: ROLES.CUSTOMER }),
    User.countDocuments({ role: ROLES.CUSTOMER, createdAt: { $gte: start, $lte: end } }),
    Order.countDocuments({ stage: 'proof', 'productionFiles.status': 'ready' }),
  ]);

  const summary = totals ?? { orders: 0, revenue: 0, revenueNet: 0, units: 0, reorders: 0 };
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
      readyForProduction: awaitingFiles,
    },
    byDivision: byDivision.map((d) => ({ key: d._id, name: d.name, orders: d.orders, units: d.units, revenue: d.revenue, completed: d.completed })),
    daily: series,
    pipeline,
  };
}
