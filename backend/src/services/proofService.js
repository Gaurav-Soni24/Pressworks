import sharp from 'sharp';
import { FILE_STATUS, ROLES } from '../constants/index.js';
import { Asset } from '../models/Asset.js';
import { Design } from '../models/Design.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { Proof } from '../models/Proof.js';
import { User } from '../models/User.js';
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
      const asset = await Asset.findById(order.variableData.asset);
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
 */
export async function issueProof(order, { source, design, uploadId, by, note }) {
  const upload = uploadId ? await Asset.findById(uploadId) : null;

  const { currentProofVersion: version } = await Order.findByIdAndUpdate(
    order._id,
    { $inc: { currentProofVersion: 1 } },
    { returnDocument: 'after', projection: { currentProofVersion: 1 } },
  );
  await Proof.updateMany({ order: order._id, status: 'pending' }, { status: 'superseded' });

  const snapshot = design
    ? { widthMm: design.widthMm, heightMm: design.heightMm, background: design.background, elements: design.elements }
    : undefined;
  const preview = await renderPreview(order, { design: snapshot, upload });
  const previewKey = preview ? `orders/${order.orderNumber}/proofs/v${version}.png` : undefined;
  if (preview) await storage.put(previewKey, preview);

  const proof = await Proof.create({
    order: order._id,
    version,
    source,
    design: snapshot,
    upload: upload?._id,
    previewKey,
    note,
    createdBy: by,
  });

  order.currentProofVersion = version;
  await moveToStage(order, 'proof', { by, note: `Proof v${version} issued` });
  return proof;
}

/** First proof, created automatically from the artwork submitted at checkout. */
export async function issueInitialProof(order) {
  const design = order.artwork.design ? await Design.findById(order.artwork.design) : null;
  return issueProof(order, {
    source: order.reorderOf ? 'reorder' : order.artwork.source,
    design,
    uploadId: order.artwork.upload,
    note: order.reorderOf ? 'Reorder of previously approved artwork' : undefined,
  });
}

async function loadCustomerProof(proofId, user) {
  const proof = await Proof.findById(proofId);
  if (!proof) throw ApiError.notFound('Proof not found');
  const order = await Order.findById(proof.order);
  // Customers can only act on proofs for their own orders (404, not 403, to avoid leaking existence).
  if (!order || String(order.customer) !== String(user._id)) throw ApiError.notFound('Proof not found');
  if (proof.status !== 'pending') throw ApiError.conflict(`Proof v${proof.version} is no longer awaiting a decision`);
  if (proof.version !== order.currentProofVersion) throw ApiError.conflict('A newer proof revision exists');
  return { proof, order };
}

/** The approval gate: approving unlocks print-file generation. */
export async function approveProof(proofId, user, { ip, system = false } = {}) {
  const { proof, order } = system ? await loadForSystem(proofId) : await loadCustomerProof(proofId, user);

  // Conditional update guards against a double-click approving twice.
  const updated = await Proof.findOneAndUpdate(
    { _id: proof._id, status: 'pending' },
    { status: 'approved', approvedBy: user._id, approvedAt: new Date(), approvedFromIp: ip },
    { returnDocument: 'after' },
  );
  if (!updated) throw ApiError.conflict('This proof was already decided');

  order.approvedProof = updated._id;
  order.productionFiles.status = FILE_STATUS.GENERATING;
  order.stageHistory.push({ stage: order.stage, by: user._id, note: `Proof v${updated.version} approved` });
  await order.save();

  // Approved artwork becomes a saved design for one-click reorders.
  if (order.artwork.design) {
    await Design.updateOne(
      { _id: order.artwork.design },
      { status: 'approved', approvedAt: new Date(), lastOrder: order._id, materialKey: order.configuration.materialKey, quantity: order.configuration.quantity },
    );
  }

  queuePrintFiles(order._id);
  if (!system) emails.proofApproved(order, user, updated);
  return updated;
}

async function loadForSystem(proofId) {
  const proof = await Proof.findById(proofId);
  const order = await Order.findById(proof.order);
  return { proof, order };
}

export async function requestChanges(proofId, user, { message }) {
  const { proof, order } = await loadCustomerProof(proofId, user);
  proof.status = 'changes_requested';
  proof.changeRequest = { message, by: user._id, at: new Date() };
  await proof.save();
  await moveToStage(order, 'artwork', { by: user._id, note: `Changes requested on v${proof.version}` });
  emails.changesRequested(order, user, proof);
  return proof;
}

/**
 * A customer revises their own artwork after requesting changes — either by
 * re-editing the design or uploading a new file. Produces the next version.
 */
export async function submitCustomerRevision(orderId, user, input) {
  const order = await Order.findOne({ _id: orderId, customer: user._id });
  if (!order) throw ApiError.notFound('Order not found');
  if (order.stage !== 'artwork') throw ApiError.conflict('Revisions can be submitted after requesting changes on a proof');

  if (input.design) {
    const product = await Product.findById(order.product);
    assertMatchesSize(input.design, order.configuration);
    await assertPrintable(input.design, product, user);
    if (order.artwork.design) {
      await Design.updateOne({ _id: order.artwork.design, owner: user._id }, { elements: input.design.elements, background: input.design.background });
    }
    const proof = await issueProof(order, { source: 'designer', design: input.design, by: user._id, note: input.note });
    emails.proofReady(order, user, proof);
    return proof;
  }

  const asset = await getAccessibleAsset(input.uploadId, user, { kind: 'artwork' });
  order.artwork.upload = asset._id;
  const proof = await issueProof(order, { source: 'upload', uploadId: asset._id, by: user._id, note: input.note });
  emails.proofReady(order, user, proof);
  return proof;
}

/** Studio issues a revised proof (e.g. after pre-press fixes on an uploaded file). */
export async function issueAdminProof(orderId, admin, { uploadId, note }) {
  const order = await Order.findById(orderId);
  if (!order) throw ApiError.notFound('Order not found');
  if (!['artwork', 'proof', 'order'].includes(order.stage))
    throw ApiError.conflict('Proofs can only be issued before production starts');
  const asset = await getAccessibleAsset(uploadId, admin, { kind: ['proof', 'artwork'] });
  const proof = await issueProof(order, { source: 'admin', uploadId: asset._id, by: admin._id, note });
  const customer = await User.findById(order.customer);
  if (customer) emails.proofReady(order, customer, proof);
  return proof;
}

export async function listProofs(order, user) {
  const proofs = await Proof.find({ order: order._id })
    .sort({ version: -1 })
    .populate('approvedBy', 'name email role')
    .populate('createdBy', 'name role')
    .populate('upload', 'originalName extension size');
  // Customers never see internal fields like the approver's IP address.
  if (user.role !== ROLES.ADMIN) for (const p of proofs) p.approvedFromIp = undefined;
  return proofs;
}
