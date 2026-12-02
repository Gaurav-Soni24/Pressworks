import { many, one, query } from '../db/index.js';
import { toOrder } from '../db/mappers.js';
import { likePattern, setParts } from '../db/sql.js';

/** Columns that may change after an order is created. */
const PATCHABLE = {
  stage: 'stage',
  currentProofVersion: 'current_proof_version',
  approvedProof: 'approved_proof_id',
  uploadAsset: 'upload_asset_id',
  paymentProvider: 'payment_provider',
  paymentStatus: 'payment_status',
  paymentReference: 'payment_reference',
  paymentSessionId: 'payment_session_id',
  paidAt: 'paid_at',
  filesStatus: 'files_status',
  filesDirectory: 'files_directory',
  filesGeneratedAt: 'files_generated_at',
  filesError: 'files_error',
  completedAt: 'completed_at',
  createdAt: 'created_at',
};

/** Guards for conditional updates: { stage: 'proof', paymentStatus: 'unpaid', customer: id }. */
const GUARDS = { stage: 'stage', paymentStatus: 'payment_status', customer: 'customer_id', filesStatus: 'files_status' };

export async function nextOrderNumber() {
  const { n } = await one("select nextval('order_number_seq')::int as n");
  return `PW-${String(n).padStart(6, '0')}`;
}

export async function insert(o) {
  const row = await one(
    `insert into orders (
       order_number, customer_id, product_id,
       product_name, product_slug, division_key, division_name, bleed_mm, safe_margin_mm, dpi,
       width_mm, height_mm, orientation, material_key, material_label, quantity,
       currency, list_unit_net, discount_pct, unit_net, items_net, setup_fee, subtotal_net, vat_rate, vat, total,
       artwork_source, design_id, upload_asset_id,
       variable_data_asset_id, variable_data_columns, variable_data_rows,
       customer_notes, reorder_of_id, stage)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32,$33,$34,'quote')
     returning id`,
    [
      o.orderNumber,
      o.customer,
      o.product,
      o.productSnapshot.name,
      o.productSnapshot.slug,
      o.productSnapshot.divisionKey,
      o.productSnapshot.divisionName,
      o.productSnapshot.print.bleedMm,
      o.productSnapshot.print.safeMarginMm,
      o.productSnapshot.print.dpi,
      o.configuration.widthMm,
      o.configuration.heightMm,
      o.configuration.orientation ?? null,
      o.configuration.materialKey,
      o.configuration.materialLabel ?? null,
      o.configuration.quantity,
      o.pricing.currency,
      o.pricing.listUnitNet,
      o.pricing.discountPct,
      o.pricing.unitNet,
      o.pricing.itemsNet,
      o.pricing.setupFee,
      o.pricing.subtotalNet,
      o.pricing.vatRate,
      o.pricing.vat,
      o.pricing.total,
      o.artwork.source,
      o.artwork.design ?? null,
      o.artwork.upload ?? null,
      o.variableData?.asset ?? null,
      o.variableData?.columns ?? null,
      o.variableData?.rowCount ?? null,
      o.customerNotes ?? null,
      o.reorderOf ?? null,
    ],
  );
  return row.id;
}

export const addHistory = (orderId, { stage, by, note, at }) =>
  query('insert into order_stage_history (order_id, stage, by_user_id, note, at) values ($1, $2, $3, $4, coalesce($5, now()))', [
    orderId,
    stage,
    by ?? null,
    note ?? null,
    at ?? null,
  ]);

const historyFor = (id) =>
  many(
    `select h.*, u.name as by_name from order_stage_history h
       left join users u on u.id = h.by_user_id
      where h.order_id = $1 order by h.at, h.id`,
    [id],
  );

const filesFor = (id) => many('select * from order_files where order_id = $1 order by created_at, filename', [id]);

/**
 * Loads one order. `customer` scopes it to that customer (others' orders simply
 * don't exist for them); `withCustomer` embeds the customer's contact details.
 */
export async function find(id, { customer, withCustomer = false, lock = false } = {}) {
  const params = [id];
  const scope = customer ? `and o.customer_id = $${params.push(customer)}` : '';
  const row = await one(
    `select o.* ${
      withCustomer
        ? `, c.id as customer__id, c.name as customer__name, c.email as customer__email, c.company as customer__company,
           c.phone as customer__phone, c.address as customer__address`
        : ''
    }
       from orders o ${withCustomer ? 'join users c on c.id = o.customer_id' : ''}
      where o.id = $1 ${scope} ${lock ? 'for update of o' : ''}`,
    params,
  );
  if (!row) return null;
  const [history, files] = await Promise.all([historyFor(row.id), filesFor(row.id)]);
  return toOrder(row, { history, files });
}

/**
 * Updates an order, optionally only if guard conditions still hold (optimistic
 * concurrency: a webhook racing a redirect, two admins clicking at once).
 * Returns the updated order, or null if nothing matched.
 */
export async function update(id, patch, guard = {}) {
  const { clause, values, empty } = setParts(patch, PATCHABLE, 1);
  if (empty) return find(id);
  const params = [id, ...values];
  const conditions = ['id = $1'];
  for (const [key, value] of Object.entries(guard)) conditions.push(`${GUARDS[key]} = $${params.push(value)}`);
  const row = await one(`update orders set ${clause} where ${conditions.join(' and ')} returning id`, params);
  return row ? find(row.id) : null;
}

export const incrementProofVersion = async (id) =>
  (await one('update orders set current_proof_version = current_proof_version + 1 where id = $1 returning current_proof_version', [id]))
    .current_proof_version;

export async function replaceFiles(orderId, files) {
  await query('delete from order_files where order_id = $1', [orderId]);
  for (const f of files) {
    await query('insert into order_files (order_id, kind, label, filename, storage_key, size_bytes) values ($1, $2, $3, $4, $5, $6)', [
      orderId,
      f.kind,
      f.label,
      f.filename,
      f.key,
      f.size,
    ]);
  }
}

export const findFile = async (orderId, fileId) =>
  one('select * from order_files where order_id = $1 and id = $2', [orderId, fileId]);

export const removeQuote = async (id, customer) =>
  (await query("delete from orders where id = $1 and customer_id = $2 and payment_status = 'unpaid' and stage = 'quote'", [id, customer]))
    .rowCount > 0;

export const existsForCustomer = async (id, customer) => Boolean(await one('select 1 from orders where id = $1 and customer_id = $2', [id, customer]));

/* ---------------- Lists ---------------- */

export async function listForCustomer(customer, { limit, skip }, { stage } = {}) {
  const params = [customer];
  const stageFilter = stage ? `and stage = $${params.push(stage)}` : '';
  const [rows, count] = await Promise.all([
    many(`select * from orders where customer_id = $1 ${stageFilter} order by created_at desc limit $${params.length + 1} offset $${params.length + 2}`, [
      ...params,
      limit,
      skip,
    ]),
    one(`select count(*)::int as c from orders where customer_id = $1 ${stageFilter}`, params),
  ]);
  return { items: rows.map((r) => toOrder(r)), total: count.c };
}

const SORTS = { created: 'o.created_at', total: 'o.total', stage: 'o.stage' };

/** Searchable job database for the production console. */
export async function listJobs({ limit, skip }, q) {
  const where = [];
  const params = [];
  if (q.view === 'archive') where.push("o.stage = 'completed'");
  else if (q.view === 'active') where.push("o.stage not in ('completed', 'quote')");
  if (q.stage) where.push(`o.stage = $${params.push(q.stage)}`);
  if (q.division) where.push(`o.division_key = $${params.push(q.division)}`);
  if (q.customer) where.push(`o.customer_id = $${params.push(q.customer)}`);
  if (q.files === 'ready') where.push("o.files_status = 'ready'");
  if (q.files === 'locked') where.push("o.files_status <> 'ready'");
  if (q.from) where.push(`o.created_at >= $${params.push(new Date(q.from))}`);
  if (q.to) where.push(`o.created_at <= $${params.push(new Date(new Date(q.to).setHours(23, 59, 59, 999)))}`);
  if (q.search) {
    const p = `$${params.push(likePattern(q.search))}`;
    where.push(`(o.order_number ilike ${p} or c.name ilike ${p} or c.email ilike ${p} or c.company ilike ${p} or o.product_name ilike ${p})`);
  }
  const filter = where.length ? `where ${where.join(' and ')}` : '';
  const sort = `${SORTS[q.sort] ?? SORTS.created} ${q.order === 'asc' ? 'asc' : 'desc'}, o.id desc`;
  const from = 'from orders o join users c on c.id = o.customer_id';
  const [rows, count] = await Promise.all([
    many(
      `select o.*, c.id as customer__id, c.name as customer__name, c.email as customer__email, c.company as customer__company
         ${from} ${filter} order by ${sort} limit $${params.length + 1} offset $${params.length + 2}`,
      [...params, limit, skip],
    ),
    one(`select count(*)::int as c ${from} ${filter}`, params),
  ]);
  return { items: rows.map((r) => toOrder(r)), total: count.c };
}

/** Paid orders for the Xero export, oldest first. */
export async function listPaid({ from, to } = {}) {
  const where = ["o.payment_status = 'paid'"];
  const params = [];
  if (from) where.push(`o.paid_at >= $${params.push(new Date(from))}`);
  if (to) where.push(`o.paid_at <= $${params.push(new Date(new Date(to).setHours(23, 59, 59, 999)))}`);
  const rows = await many(
    `select o.*, c.id as customer__id, c.name as customer__name, c.email as customer__email, c.company as customer__company
       from orders o join users c on c.id = o.customer_id
      where ${where.join(' and ')} order by o.paid_at`,
    params,
  );
  return rows.map((r) => toOrder(r));
}

/* ---------------- Customer dashboard ---------------- */

export async function dashboard(customer) {
  const [stageCounts, recent, active, spend] = await Promise.all([
    many('select stage, count(*)::int as count from orders where customer_id = $1 group by stage', [customer]),
    many('select * from orders where customer_id = $1 order by created_at desc limit 5', [customer]),
    many(
      `select o.*, p.id as latest_id, p.version as latest_version, p.status as latest_status, p.created_at as latest_created_at
         from orders o
         left join lateral (select * from proofs where order_id = o.id order by version desc limit 1) p on true
        where o.customer_id = $1 and o.stage in ('proof', 'artwork') and o.approved_proof_id is null
        order by o.updated_at desc limit 5`,
      [customer],
    ),
    one("select coalesce(sum(total), 0)::int as total, count(*)::int as orders from orders where customer_id = $1 and payment_status = 'paid'", [
      customer,
    ]),
  ]);
  return {
    stageCounts: Object.fromEntries(stageCounts.map((s) => [s.stage, s.count])),
    recentOrders: recent.map((r) => toOrder(r)),
    activeProofs: active.map((r) => ({
      ...toOrder(r),
      latestProof: r.latest_id ? { _id: r.latest_id, order: r.id, version: r.latest_version, status: r.latest_status, createdAt: r.latest_created_at } : null,
    })),
    lifetime: { spend: spend.total, paidOrders: spend.orders },
  };
}
