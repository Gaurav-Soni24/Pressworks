import { many, one, query } from '../db/index.js';
import { toDesign, toProduct } from '../db/mappers.js';
import { insertParts, setParts } from '../db/sql.js';

const COLUMNS = {
  owner: 'owner_id',
  product: 'product_id',
  name: 'name',
  widthMm: 'width_mm',
  heightMm: 'height_mm',
  background: 'background',
  elements: { col: 'elements', json: true },
  materialKey: 'material_key',
  quantity: 'quantity',
  status: 'status',
  approvedAt: 'approved_at',
  lastOrder: 'last_order_id',
};

export async function create(data) {
  const { columns, placeholders, values } = insertParts(data, COLUMNS);
  return toDesign(await one(`insert into designs (${columns}) values (${placeholders}) returning *`, values));
}

export async function findById(id, { ownerId } = {}) {
  const row = ownerId
    ? await one('select * from designs where id = $1 and owner_id = $2', [id, ownerId])
    : await one('select * from designs where id = $1', [id]);
  return toDesign(row);
}

/** `guard` adds extra WHERE conditions, e.g. { owner: userId }. */
export async function update(id, patch, guard = {}) {
  const { clause, values, empty } = setParts(patch, COLUMNS, 1);
  if (empty) return findById(id);
  const conditions = ['id = $1'];
  const params = [id, ...values];
  if (guard.owner) conditions.push(`owner_id = $${params.push(guard.owner)}`);
  return toDesign(await one(`update designs set ${clause} where ${conditions.join(' and ')} returning *`, params));
}

export const remove = async (id, ownerId) => (await query('delete from designs where id = $1 and owner_id = $2', [id, ownerId])).rowCount > 0;

export const countForOwner = async (ownerId) => (await one('select count(*)::int as c from designs where owner_id = $1', [ownerId])).c;

/** A design with its product (and the product's division) embedded, as the designer needs. */
const WITH_PRODUCT = `
  select ds.*, row_to_json(p.*) as product_row,
         d.id as division__id, d.key as division__key, d.name as division__name
    from designs ds
    join products p on p.id = ds.product_id
    join divisions d on d.id = p.division_id`;

function withProduct(row) {
  const p = row.product_row;
  // row_to_json gives snake_case keys exactly like a products row.
  const product = toProduct({ ...p, division__id: row.division__id, division__key: row.division__key, division__name: row.division__name });
  return toDesign({ ...row, product });
}

export async function listForOwner(ownerId, { limit, skip }, { status } = {}) {
  const params = [ownerId];
  const statusFilter = status ? `and ds.status = $${params.push(status)}` : '';
  const [rows, count] = await Promise.all([
    many(`${WITH_PRODUCT} where ds.owner_id = $1 ${statusFilter} order by ds.updated_at desc limit $${params.length + 1} offset $${params.length + 2}`, [
      ...params,
      limit,
      skip,
    ]),
    one(`select count(*)::int as c from designs ds where ds.owner_id = $1 ${statusFilter}`, params),
  ]);
  return { items: rows.map(withProduct), total: count.c };
}

export async function findWithProduct(id, ownerId) {
  const row = await one(`${WITH_PRODUCT} where ds.id = $1 and ds.owner_id = $2`, [id, ownerId]);
  return row ? withProduct(row) : null;
}

