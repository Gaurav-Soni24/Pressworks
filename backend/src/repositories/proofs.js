import { many, one, query } from '../db/index.js';
import { toProof } from '../db/mappers.js';

export async function create(p) {
  return toProof(
    await one(
      `insert into proofs (order_id, version, source, design, upload_asset_id, preview_key, note, created_by)
       values ($1, $2, $3, $4, $5, $6, $7, $8) returning *`,
      [p.order, p.version, p.source, p.design ? JSON.stringify(p.design) : null, p.upload ?? null, p.previewKey ?? null, p.note ?? null, p.createdBy ?? null],
    ),
  );
}

export const findById = async (id) => toProof(await one('select * from proofs where id = $1', [id]));

export const latestForOrder = async (orderId) => toProof(await one('select * from proofs where order_id = $1 order by version desc limit 1', [orderId]));

export const supersedePending = (orderId) => query("update proofs set status = 'superseded' where order_id = $1 and status = 'pending'", [orderId]);

/** Conditional: only a still-pending proof can be approved (guards double clicks). */
export async function approve(id, { by, ip }) {
  return toProof(
    await one(
      `update proofs set status = 'approved', approved_by = $2, approved_at = now(), approved_from_ip = $3
        where id = $1 and status = 'pending' returning *`,
      [id, by, ip ?? null],
    ),
  );
}

export async function requestChanges(id, { by, message }) {
  return toProof(
    await one(
      `update proofs set status = 'changes_requested', change_message = $2, change_by = $3, change_at = now()
        where id = $1 and status = 'pending' returning *`,
      [id, message, by],
    ),
  );
}

/** Full revision history with the people and files involved. */
export async function listForOrder(orderId) {
  const rows = await many(
    `select p.*,
            ap.id as approver__id, ap.name as approver__name, ap.email as approver__email, ap.role as approver__role,
            cr.id as creator__id, cr.name as creator__name, cr.role as creator__role,
            a.id as upload__id, a.original_name as upload__original_name, a.extension as upload__extension, a.size_bytes as upload__size
       from proofs p
       left join users ap on ap.id = p.approved_by
       left join users cr on cr.id = p.created_by
       left join assets a on a.id = p.upload_asset_id
      where p.order_id = $1
      order by p.version desc`,
    [orderId],
  );
  return rows.map(toProof);
}
