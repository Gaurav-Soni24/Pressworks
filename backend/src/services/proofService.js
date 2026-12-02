import sharp from 'sharp';
import { FILE_STATUS, ROLES } from '../constants/index.js';
import { afterCommit, tx } from '../db/index.js';
import * as assets from '../repositories/assets.js';
import * as catalog from '../repositories/catalog.js';
import * as designs from '../repositories/designs.js';
import * as orders from '../repositories/orders.js';
import * as proofs from '../repositories/proofs.js';
import * as users from '../repositories/users.js';
import { loadImages } from '../render/images.js';
import { renderDesignPng } from '../render/renderPng.js';
import { ApiError } from '../utils/ApiError.js';
import { getAccessibleAsset, readCsvRows } from './assetService.js';
import { assertMatchesSize, assertPrintable } from './designService.js';
import { emails } from './emailService.js';
import { moveToStage } from './pipelineService.js';
import { queuePrintFiles } from './printFileService.js';
import { storage } from './storageService.js';

const PREVIEW_DPI = 150;
const PREVIEW_MAX_PX = 1600;

/** Renders the exact proof image the customer will approve (same engine as the print file). */
async function renderPreview(order, { design, upload }) {
  if (design) {
    const images = await loadImages(design.elements);
    let row;
    if (order.variableData?.asset) {
      const asset = await assets.findById(order.variableData.asset);
      [row] = await readCsvRows(asset);
    }
    return renderDesignPng(design, { dpi: PREVIEW_DPI, row, images });
  }
  if (['png', 'svg'].includes(upload.extension)) {
    const raw = await storage.read(upload.key);
    return sharp(raw, { density: PREVIEW_DPI })
      .resize(PREVIEW_MAX_PX, PREVIEW_MAX_PX, { fit: 'inside', withoutEnlargement: true })
      .png()
      .toBuffer();
  }
  return null; // PDF/AI: the customer reviews the original file itself
}

/**
 * Issues the next proof revision (v1, v2, ...). Older pending revisions are
 * superseded, so exactly one proof is ever awaiting a decision.
 *
 * The preview is rendered and uploaded first (slow, outside the transaction);
 * the version bump, supersede, insert and stage move then commit together.
 */
export async function issueProof(order, { source, design, uploadId, by, note }) {
  const upload = uploadId ? await assets.findById(uploadId) : null;
  const snapshot = design
    ? { widthMm: design.widthMm, heightMm: design.heightMm, background: design.background, elements: design.elements }
    : undefined;

  const preview = await renderPreview(order, { design: snapshot, upload });
  // Unique per attempt, so a rolled-back revision can never overwrite a real one.
  const previewKey = preview ? `orders/${order.orderNumber}/proofs/${Date.now().toString(36)}.png` : undefined;
  if (preview) await storage.put(previewKey, preview);

  return tx(async () => {
    const version = await orders.incrementProofVersion(order._id);
    await proofs.supersedePending(order._id);
    const proof = await proofs.create({ order: order._id, version, source, design: snapshot, upload: upload?._id, previewKey, note, createdBy: by });
    await moveToStage({ ...order, stage: (await orders.find(order._id)).stage }, 'proof', { by, note: `Proof v${version} issued` });
    return proof;
  });
}

/** First proof, created automatically from the artwork submitted at checkout. */
export async function issueInitialProof(order) {
  const design = order.artwork.design ? await designs.findById(order.artwork.design) : null;
  return issueProof(order, {
    source: order.reorderOf ? 'reorder' : order.artwork.source,
    design,
    uploadId: order.artwork.upload,
    note: order.reorderOf ? 'Reorder of previously approved artwork' : undefined,
  });
}

async function loadCustomerProof(proofId, user) {
  const proof = await proofs.findById(proofId);
  if (!proof) throw ApiError.notFound('Proof not found');
  // Customers can only act on proofs for their own orders (404, not 403, to avoid leaking existence).
  const order = await orders.find(proof.order, { customer: user._id });
  if (!order) throw ApiError.notFound('Proof not found');
  if (proof.status !== 'pending') throw ApiError.conflict(`Proof v${proof.version} is no longer awaiting a decision`);
  if (proof.version !== order.currentProofVersion) throw ApiError.conflict('A newer proof revision exists');
  return { proof, order };
}

async function loadForSystem(proofId) {
  const proof = await proofs.findById(proofId);
  return { proof, order: await orders.find(proof.order) };
}

/** The approval gate: approving unlocks print-file generation. */
export async function approveProof(proofId, user, { ip, system = false } = {}) {
  const { proof, order } = system ? await loadForSystem(proofId) : await loadCustomerProof(proofId, user);

  const updated = await tx(async () => {
    // Conditional update guards against a double-click approving twice.
    const approved = await proofs.approve(proof._id, { by: user._id, ip });
    if (!approved) throw ApiError.conflict('This proof was already decided');

    await orders.update(order._id, { approvedProof: approved._id, filesStatus: FILE_STATUS.GENERATING, filesError: null });
    await orders.addHistory(order._id, { stage: order.stage, by: user._id, note: `Proof v${approved.version} approved` });

    // Approved artwork becomes a saved design for one-click reorders.
    if (order.artwork.design) {
      await designs.update(order.artwork.design, {
        status: 'approved',
        approvedAt: new Date(),
        lastOrder: order._id,
        materialKey: order.configuration.materialKey,
        quantity: order.configuration.quantity,
      });
    }
    afterCommit(() => queuePrintFiles(order._id));
    return approved;
  });

  if (!system) emails.proofApproved(order, user, updated);
  return updated;
}

export async function requestChanges(proofId, user, { message }) {
  const { proof, order } = await loadCustomerProof(proofId, user);
  const updated = await tx(async () => {
    const changed = await proofs.requestChanges(proof._id, { by: user._id, message });
    if (!changed) throw ApiError.conflict('This proof was already decided');
    await moveToStage(order, 'artwork', { by: user._id, note: `Changes requested on v${proof.version}` });
    return changed;
  });
  emails.changesRequested(order, user, updated);
  return updated;
}

/**
 * A customer revises their own artwork after requesting changes — either by
 * re-editing the design or uploading a new file. Produces the next version.
 */
export async function submitCustomerRevision(orderId, user, input) {
  const order = await orders.find(orderId, { customer: user._id });
  if (!order) throw ApiError.notFound('Order not found');
  if (order.stage !== 'artwork') throw ApiError.conflict('Revisions can be submitted after requesting changes on a proof');

  let proof;
  if (input.design) {
    const product = await catalog.findProduct(order.product);
    assertMatchesSize(input.design, order.configuration);
    await assertPrintable(input.design, product, user);
    if (order.artwork.design) {
      await designs.update(order.artwork.design, { elements: input.design.elements, background: input.design.background }, { owner: user._id });
    }
    proof = await issueProof(order, { source: 'designer', design: input.design, by: user._id, note: input.note });
  } else {
    const asset = await getAccessibleAsset(input.uploadId, user, { kind: 'artwork' });
    await orders.update(order._id, { uploadAsset: asset._id });
    proof = await issueProof(order, { source: 'upload', uploadId: asset._id, by: user._id, note: input.note });
  }
  emails.proofReady(order, user, proof);
  return proof;
}

/** Studio issues a revised proof (e.g. after pre-press fixes on an uploaded file). */
export async function issueAdminProof(orderId, admin, { uploadId, note }) {
  const order = await orders.find(orderId);
  if (!order) throw ApiError.notFound('Order not found');
  if (!['artwork', 'proof', 'order'].includes(order.stage)) throw ApiError.conflict('Proofs can only be issued before production starts');
  const asset = await getAccessibleAsset(uploadId, admin, { kind: ['proof', 'artwork'] });
  const proof = await issueProof(order, { source: 'admin', uploadId: asset._id, by: admin._id, note });
  const customer = await users.findById(order.customer);
  if (customer) emails.proofReady(order, customer, proof);
  return proof;
}

export async function listProofs(order, user) {
  const list = await proofs.listForOrder(order._id);
  // Customers never see internal fields like the approver's IP address.
  if (user.role !== ROLES.ADMIN) for (const p of list) delete p.approvedFromIp;
  return list;
}
