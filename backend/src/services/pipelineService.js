import { ADMIN_TRANSITIONS, STAGE_LABELS } from '@pressworks/shared';
import { FILE_STATUS } from '../constants/index.js';
import { Order } from '../models/Order.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { emails } from './emailService.js';

/** Moves an order to a stage and records who did it, when, and why. */
export async function moveToStage(order, stage, { by, note } = {}) {
  if (order.stage === stage) return order;
  order.stage = stage;
  order.stageHistory.push({ stage, by, note });
  if (stage === 'completed') order.completedAt = new Date();
  await order.save();
  return order;
}

/**
 * Administrator-driven pipeline moves, with business guards:
 *  - production requires an approved proof and generated print files (approval gate)
 *  - completion triggers the customer's completion email
 */
export async function advanceOrder(orderId, admin, { to, note }) {
  const order = await Order.findById(orderId);
  if (!order) throw ApiError.notFound('Order not found');

  const allowed = ADMIN_TRANSITIONS[order.stage] ?? [];
  if (!allowed.includes(to)) {
    throw ApiError.conflict(`An order in ${STAGE_LABELS[order.stage]} cannot move to ${STAGE_LABELS[to] ?? to}`);
  }
  if (to === 'production') {
    if (!order.approvedProof) throw ApiError.conflict('The customer has not approved a proof yet');
    if (order.productionFiles.status !== FILE_STATUS.READY)
      throw ApiError.conflict('Print files are not ready yet — regenerate them before production');
  }

  // Conditional on the stage we validated against: if another admin moved the
  // job in the meantime, nothing matches and this request gets a 409 instead
  // of skipping or repeating a stage.
  const update = { $set: { stage: to }, $push: { stageHistory: { stage: to, by: admin._id, note } } };
  if (to === 'completed') update.$set.completedAt = new Date();
  const moved = await Order.findOneAndUpdate({ _id: order._id, stage: order.stage }, update, { returnDocument: 'after' });
  if (!moved) throw ApiError.conflict('This job was just updated by someone else — refresh and try again');

  const customer = await User.findById(order.customer);
  if (customer) {
    if (to === 'completed') emails.orderCompleted(moved, customer);
    else emails.stageChanged(moved, customer, STAGE_LABELS[to]);
  }
  return moved;
}
