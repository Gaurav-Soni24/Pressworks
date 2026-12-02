import * as orders from '../repositories/orders.js';
import * as users from '../repositories/users.js';
import { ApiError } from '../utils/ApiError.js';

/* ---------------- Users ---------------- */

export const listUsers = (paging, filters) => users.search(paging, filters);

export async function updateUser(id, admin, { role, isActive }) {
  if (String(id) === String(admin._id) && (role !== undefined || isActive === false)) {
    throw ApiError.badRequest('You cannot change your own role or deactivate yourself');
  }
  const updated = await users.update(id, { role, isActive });
  if (!updated) throw ApiError.notFound('User not found');
  return updated;
}

/* ---------------- Job database ---------------- */

/** Customers' production file locations are never needed in list views. */
const stripFileKeys = (order) => {
  const { stageHistory: _history, ...rest } = order;
  return { ...rest, productionFiles: { status: order.productionFiles.status, generatedAt: order.productionFiles.generatedAt, error: order.productionFiles.error } };
};

/**
 * Searchable job database: free-text (order number, customer, product), filters
 * for stage, customer, product family, file status and date range, and an
 * archive view for completed work.
 */
export async function listJobs(paging, query) {
  const { items, total } = await orders.listJobs(paging, query);
  return { items: items.map(stripFileKeys), total };
}

export const exportableOrders = (range) => orders.listPaid(range);
