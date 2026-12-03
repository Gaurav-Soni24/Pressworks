import sharp from 'sharp';
import { ZipArchive } from 'archiver';
import { FILE_STATUS } from '../constants/index.js';
import { tx } from '../db/index.js';
import * as assets from '../repositories/assets.js';
import * as orders from '../repositories/orders.js';
import * as proofs from '../repositories/proofs.js';
import { loadImages } from '../render/images.js';
import { rasterToPdf, renderDesignPdf } from '../render/renderPdf.js';
import { renderDesignPng } from '../render/renderPng.js';
import { logger } from '../utils/logger.js';
import { readCsvRows } from './assetService.js';
import { storage } from './storageService.js';

/**
 * The print-file engine. Runs on the server once a proof is approved and turns
 * that exact proof into production output, named and grouped as
 *   orders/<OrderID>/<OrderID>_<ProductType>_<Date>_Output/<OrderID>_<ProductType>_<Date>_<file>
 */
export function outputBaseName(order, date = new Date()) {
  const day = date.toISOString().slice(0, 10);
  return `${order.orderNumber}_${order.productSnapshot.divisionKey}_${day}`;
}

function zipBuffers(entries) {
  return new Promise((resolve, reject) => {
    const archive = new ZipArchive({ zlib: { level: 6 } });
    const chunks = [];
    archive.on('data', (c) => chunks.push(c));
    archive.on('end', () => resolve(Buffer.concat(chunks)));
    archive.on('error', reject);
    for (const { name, data } of entries) archive.append(data, { name });
    archive.finalize();
  });
}

const rowLabel = (index) => String(index + 1).padStart(4, '0');

async function buildFromDesign(order, proof, base) {
  const { bleedMm, dpi } = order.productSnapshot.print;
  const design = proof.design;
  const images = await loadImages(design.elements);
  const outputs = [];

  if (order.variableData?.asset) {
    const asset = await assets.findById(order.variableData.asset);
    const rows = await readCsvRows(asset);
    // One artwork file per CSV row, plus a combined imposition-ready PDF.
    const perRow = [];
    for (const [index, row] of rows.entries()) {
      perRow.push({
        name: `${base}_row-${rowLabel(index)}.pdf`,
        data: await renderDesignPdf(design, { bleedMm, rows: [row], images, title: `${base} row ${index + 1}` }),
      });
    }
    outputs.push(
      {
        kind: 'pdf',
        label: `Combined PDF (${rows.length} pages)`,
        filename: `${base}_print_all-rows.pdf`,
        data: await renderDesignPdf(design, { bleedMm, rows, images, title: base }),
      },
      {
        kind: 'variable-zip',
        label: `Per-row artwork (${rows.length} files)`,
        filename: `${base}_variable-data.zip`,
        data: await zipBuffers(perRow),
      },
      {
        kind: 'png',
        label: `High-res PNG, row 1 master (${dpi} dpi)`,
        filename: `${base}_print_row-0001.png`,
        data: await renderDesignPng(design, { dpi, bleedMm, row: rows[0], images }),
      },
    );
  } else {
    outputs.push(
      {
        kind: 'pdf',
        label: `Vector PDF with ${bleedMm} mm bleed`,
        filename: `${base}_print.pdf`,
        data: await renderDesignPdf(design, { bleedMm, images, title: base }),
      },
      {
        kind: 'png',
        label: `High-res PNG (${dpi} dpi)`,
        filename: `${base}_print.png`,
        data: await renderDesignPng(design, { dpi, bleedMm, images }),
      },
    );
  }
  return outputs;
}

async function buildFromUpload(order, proof, base) {
  const { bleedMm, dpi } = order.productSnapshot.print;
  const { widthMm, heightMm } = order.configuration;
  const asset = await assets.findById(proof.upload);
  const raw = await storage.read(asset.key);

  // PDF / AI artwork is already production vector — pass it through untouched for pre-press.
  if (['pdf', 'ai'].includes(asset.extension)) {
    return [{ kind: 'source', label: `Customer artwork (${asset.extension.toUpperCase()}, pass-through)`, filename: `${base}_artwork.${asset.extension}`, data: raw }];
  }

  const widthPx = Math.round(((widthMm + bleedMm * 2) / 25.4) * dpi);
  const heightPx = Math.round(((heightMm + bleedMm * 2) / 25.4) * dpi);
  const png = await sharp(raw, { density: dpi })
    .resize(widthPx, heightPx, { fit: 'cover' })
    .png()
    .withMetadata({ density: dpi })
    .toBuffer();
  return [
    { kind: 'pdf', label: `PDF with ${bleedMm} mm bleed`, filename: `${base}_print.pdf`, data: await rasterToPdf(png, { widthMm, heightMm, bleedMm, title: base }) },
    { kind: 'png', label: `High-res PNG (${dpi} dpi)`, filename: `${base}_print.png`, data: png },
  ];
}

/**
 * Generates and stores every production file for an order from its approved
 * proof. Safe to re-run: it replaces the previous output.
 */
export async function generatePrintFiles(orderId) {
  const order = await orders.find(orderId);
  if (!order?.approvedProof) return;
  const proof = await proofs.findById(order.approvedProof);
  await orders.update(order._id, { filesStatus: FILE_STATUS.GENERATING, filesError: null });

  try {
    const base = outputBaseName(order);
    const directory = `orders/${order.orderNumber}/${base}_Output`;
    const outputs = proof.design?.elements ? await buildFromDesign(order, proof, base) : await buildFromUpload(order, proof, base);

    if (order.productionFiles.directory) await storage.remove(order.productionFiles.directory);
    const files = [];
    for (const output of outputs) {
      const key = `${directory}/${output.filename}`;
      await storage.put(key, output.data);
      files.push({ kind: output.kind, label: output.label, filename: output.filename, key, size: output.data.length });
    }

    // File rows and the READY flag land together.
    await tx(async () => {
      await orders.replaceFiles(order._id, files);
      await orders.update(order._id, { filesStatus: FILE_STATUS.READY, filesDirectory: directory, filesGeneratedAt: new Date(), filesError: null });
    });
  } catch (err) {
    logger.error(`Print-file generation failed for ${order.orderNumber}`, err);
    await orders.update(order._id, {
      filesStatus: FILE_STATUS.FAILED,
      filesError: 'Print-file generation failed. Check the artwork and regenerate.',
    });
  }
}

/**
 * Generation runs off the request path so approving a proof responds
 * instantly. A queue (BullMQ + Redis) is the drop-in upgrade at scale.
 */
export function queuePrintFiles(orderId) {
  if (process.env.VERCEL) {
    return generatePrintFiles(orderId).catch((err) => logger.error('Print job crashed', err));
  }
  setImmediate(() => generatePrintFiles(orderId).catch((err) => logger.error('Print job crashed', err)));
}
