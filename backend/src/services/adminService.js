import mongoose from 'mongoose';
import { Order } from '../models/Order.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { escapeRegex } from '../utils/pagination.js';

/* ---------------- Users ---------------- */

export async function listUsers({ page, limit, skip }, { search, role, status }) {
  const filter = {};
  if (role) filter.role = role;
  if (status) filter.isActive = status === 'active';
  if (search) {
    const rx = { $regex: escapeRegex(search), $options: 'i' };
    filter.$or = [{ name: rx }, { email: rx }, { company: rx }];
  }
  const [users, total] = await Promise.all([User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit), User.countDocuments(filter)]);

  const stats = await Order.aggregate([
    { $match: { customer: { $in: users.map((u) => u._id) }, 'payment.status': 'paid' } },
    { $group: { _id: '$customer', orders: { $sum: 1 }, spend: { $sum: '$pricing.total' } } },
  ]);
  const byUser = new Map(stats.map((s) => [String(s._id), s]));
  const items = users.map((u) => ({ ...u.toJSON(), orders: byUser.get(String(u._id))?.orders ?? 0, spend: byUser.get(String(u._id))?.spend ?? 0 }));
  return { items, total };
}

export async function updateUser(id, admin, { role, isActive }) {
  if (String(id) === String(admin._id) && (role !== undefined || isActive === false)) {
    throw ApiError.badRequest('You cannot change your own role or deactivate yourself');
  }
  const user = await User.findById(id);
  if (!user) throw ApiError.notFound('User not found');
  if (role !== undefined) user.role = role;
  if (isActive !== undefined) user.isActive = isActive;
  await user.save();
  return user;
}

/* ---------------- Job database ---------------- */

/**
 * Searchable job database: free-text (order number, customer name/email),
 * filters for stage, customer, product family and date range, and an archive
 * view for completed work.
 */
export async function listJobs({ page, limit, skip }, query) {
  const match = {};
  if (query.view === 'archive') match.stage = 'completed';
  else if (query.view === 'active') match.stage = { $nin: ['completed', 'quote'] };
  if (query.stage) match.stage = query.stage;
  if (query.division) match['productSnapshot.divisionKey'] = query.division;
  if (query.customer && mongoose.isValidObjectId(query.customer)) match.customer = new mongoose.Types.ObjectId(query.customer);
  if (query.files === 'ready') match['productionFiles.status'] = 'ready';
  if (query.files === 'locked') match['productionFiles.status'] = { $ne: 'ready' };
  if (query.from || query.to) {
    match.createdAt = {};
    if (query.from) match.createdAt.$gte = new Date(query.from);
    if (query.to) match.createdAt.$lte = new Date(new Date(query.to).setHours(23, 59, 59, 999));
  }

  const pipeline = [
    { $match: match },
    { $lookup: { from: 'users', localField: 'customer', foreignField: '_id', as: 'customer', pipeline: [{ $project: { name: 1, email: 1, company: 1 } }] } },
    { $unwind: '$customer' },
  ];
  if (query.search) {
    const rx = { $regex: escapeRegex(query.search), $options: 'i' };
    pipeline.push({ $match: { $or: [{ orderNumber: rx }, { 'customer.name': rx }, { 'customer.email': rx }, { 'customer.company': rx }, { 'productSnapshot.name': rx }] } });
  }

  const sortField = { created: 'createdAt', total: 'pricing.total', stage: 'stage' }[query.sort] ?? 'createdAt';
  const [result] = await Order.aggregate([
    ...pipeline,
    {
      $facet: {
        items: [
          { $sort: { [sortField]: query.order === 'asc' ? 1 : -1, _id: -1 } },
          { $skip: skip },
          { $limit: limit },
          { $project: { 'productionFiles.files.key': 0, 'productionFiles.directory': 0, stageHistory: 0 } },
        ],
        total: [{ $count: 'count' }],
      },
    },
  ]);
  return {
    items: result.items.map((o) => ({ ...o, readyForProduction: o.productionFiles?.status === 'ready' })),
    total: result.total[0]?.count ?? 0,
  };
}

export async function exportableOrders({ from, to }) {
  const filter = { 'payment.status': 'paid' };
  if (from || to) {
    filter['payment.paidAt'] = {};
    if (from) filter['payment.paidAt'].$gte = new Date(from);
    if (to) filter['payment.paidAt'].$lte = new Date(new Date(to).setHours(23, 59, 59, 999));
  }
  return Order.find(filter).sort({ 'payment.paidAt': 1 }).populate('customer', 'name email company');
}
