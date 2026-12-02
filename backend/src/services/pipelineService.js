import { ADMIN_TRANSITIONS, STAGE_LABELS } from '@pressworks/shared';
import { FILE_STATUS } from '../constants/index.js';
import { afterCommit, tx } from '../db/index.js';
import * as orders from '../repositories/orders.js';
import * as users from '../repositories/users.js';
import { ApiError } from '../utils/ApiError.js';
import { emails } from './emailService.js';

/**
 * Moves an order to a stage and records who did it, when, and why — both in
 * one transaction. With `from`, the move only happens if the order is still in
 * that stage (returns null otherwise), so concurrent moves can't collide.
 */
export async function moveToStage(order, stage, { by, note, from } = {}) {
  if (order.stage === stage) return order;
  return tx(async () => {
    const patch = { stage, ...(stage === 'completed' && { completedAt: new Date() }) };
    const updated = await orders.update(order._id, patch, from ? { stage: from } : {});
    if (!updated) return null;
    await orders.addHistory(order._id, { stage, by, note });
    return orders.find(order._id);
  });
}

/**
 * Administrator-driven pipeline moves, with business guards:
 *  - production requires an approved proof and generated print files (approval gate)
 *  - completion triggers the customer's completion email
 */
export async function advanceOrder(orderId, admin, { to, note }) {
  const order = await orders.find(orderId);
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
  const moved = await moveToStage(order, to, { by: admin._id, note, from: order.stage });
  if (!moved) throw ApiError.conflict('This job was just updated by someone else — refresh and try again');

  afterCommit(async () => {
    const customer = await users.findById(order.customer);
    if (!customer) return;
    if (to === 'completed') emails.orderCompleted(moved, customer);
    else emails.stageChanged(moved, customer, STAGE_LABELS[to]);
  });
  return moved;
}
