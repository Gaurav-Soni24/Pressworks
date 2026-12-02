import { many, one, query } from '../db/index.js';
import { toDivision, toGalleryItem, toProduct, toTemplate } from '../db/mappers.js';
import { insertParts, likePattern, setParts } from '../db/sql.js';

/* ---------------- Divisions ---------------- */

const DIVISION_COLUMNS = { key: 'key', name: 'name', tagline: 'tagline', description: 'description', sortOrder: 'sort_order', isActive: 'is_active' };

export async function listDivisions({ includeInactive = false } = {}) {
  const rows = await many(
    `select d.*, (select count(*)::int from products p where p.division_id = d.id and p.is_active) as product_count
       from divisions d
      ${includeInactive ? '' : 'where d.is_active'}
      order by d.sort_order, d.name`,
  );
  return rows.map(toDivision);
}

export const findDivisionByKey = async (key) => toDivision(await one('select * from divisions where key = $1', [key]));

export async function createDivision(data) {
  const { columns, placeholders, values } = insertParts(data, DIVISION_COLUMNS);
  return toDivision(await one(`insert into divisions (${columns}) values (${placeholders}) returning *`, values));
}

export async function updateDivision(id, data) {
  const { clause, values, empty } = setParts(data, DIVISION_COLUMNS, 1);
  if (empty) return toDivision(await one('select * from divisions where id = $1', [id]));
  return toDivision(await one(`update divisions set ${clause} where id = $1 returning *`, [id, ...values]));
}

/* ---------------- Products ---------------- */

const PRODUCT_COLUMNS = {
  division: 'division_id',
  name: 'name',
  slug: 'slug',
  summary: 'summary',
  description: 'description',
  highlights: 'highlights',
  turnaroundDays: 'turnaround_days',
  sizing: { col: 'sizing', json: true },
  materials: { col: 'materials', json: true },
  quantity: { col: 'quantity', json: true },
  pricing: { col: 'pricing', json: true },
  print: { col: 'print', json: true },
  supportsVariableData: 'supports_variable_data',
  isActive: 'is_active',
  sortOrder: 'sort_order',
};

const PRODUCT_SELECT = `
  select p.*, d.id as division__id, d.key as division__key, d.name as division__name, d.tagline as division__tagline
    from products p join divisions d on d.id = p.division_id`;

export async function listProducts({ division, search, includeInactive = false } = {}) {
  const where = [];
  const params = [];
  if (!includeInactive) where.push('p.is_active');
  if (division) where.push(`d.key = $${params.push(division)}`);
  if (search) where.push(`p.name ilike $${params.push(likePattern(search))}`);
  const rows = await many(`${PRODUCT_SELECT} ${where.length ? `where ${where.join(' and ')}` : ''} order by p.sort_order, p.name`, params);
  return rows.map(toProduct);
}

export async function findProduct(id, { activeOnly = false } = {}) {
  return toProduct(await one(`${PRODUCT_SELECT} where p.id = $1 ${activeOnly ? 'and p.is_active' : ''}`, [id]));
}

export const findProductBySlug = async (slug) => toProduct(await one(`${PRODUCT_SELECT} where p.slug = $1 and p.is_active`, [slug]));

export async function createProduct(data) {
  const { columns, placeholders, values } = insertParts(data, PRODUCT_COLUMNS);
  const row = await one(`insert into products (${columns}) values (${placeholders}) returning id`, values);
  return findProduct(row.id);
}

export async function updateProduct(id, data) {
  const { clause, values, empty } = setParts(data, PRODUCT_COLUMNS, 1);
  if (!empty) {
    const row = await one(`update products set ${clause} where id = $1 returning id`, [id, ...values]);
    if (!row) return null;
  }
  return findProduct(id);
}

/* ---------------- Templates ---------------- */

const TEMPLATE_COLUMNS = {
  product: 'product_id',
  name: 'name',
  group: 'group_name',
  background: 'background',
  elements: { col: 'elements', json: true },
  isDefault: 'is_default',
  isActive: 'is_active',
};

export async function listTemplates(productId, { activeOnly = false } = {}) {
  const rows = await many(
    `select * from templates where product_id = $1 ${activeOnly ? 'and is_active' : ''} order by is_default desc, name`,
    [productId],
  );
  return rows.map(toTemplate);
}

/** Only one default per product: clearing the others first keeps the unique index happy. */
async function clearDefaults(productId, exceptId = null) {
  await query('update templates set is_default = false where product_id = $1 and is_default and id is distinct from $2', [productId, exceptId]);
}

export async function createTemplate(data) {
  if (data.isDefault) await clearDefaults(data.product);
  const { columns, placeholders, values } = insertParts(data, TEMPLATE_COLUMNS);
  return toTemplate(await one(`insert into templates (${columns}) values (${placeholders}) returning *`, values));
}

export async function updateTemplate(id, data) {
  const existing = await one('select product_id from templates where id = $1', [id]);
  if (!existing) return null;
  if (data.isDefault) await clearDefaults(data.product ?? existing.product_id, id);
  const { clause, values, empty } = setParts(data, TEMPLATE_COLUMNS, 1);
  if (empty) return toTemplate(await one('select * from templates where id = $1', [id]));
  return toTemplate(await one(`update templates set ${clause} where id = $1 returning *`, [id, ...values]));
}

export const deleteTemplate = async (id) => (await query('delete from templates where id = $1', [id])).rowCount > 0;

/* ---------------- Gallery ---------------- */

const GALLERY_COLUMNS = {
  division: 'division_id',
  product: 'product_id',
  title: 'title',
  client: 'client',
  description: 'description',
  specs: 'specs',
  image: 'image_asset_id',
  isPublished: 'is_published',
  sortOrder: 'sort_order',
};

const GALLERY_SELECT = `
  select g.*,
         d.id as division__id, d.key as division__key, d.name as division__name,
         p.id as product__id, p.name as product__name, p.slug as product__slug,
         a.id as image__id, a.width_px as image__width_px, a.height_px as image__height_px
    from gallery_items g
    join divisions d on d.id = g.division_id
    left join products p on p.id = g.product_id
    join assets a on a.id = g.image_asset_id`;

export async function listGallery({ division, publishedOnly = true } = {}) {
  const where = [];
  const params = [];
  if (publishedOnly) where.push('g.is_published');
  if (division) where.push(`d.key = $${params.push(division)}`);
  const rows = await many(`${GALLERY_SELECT} ${where.length ? `where ${where.join(' and ')}` : ''} order by g.sort_order, g.created_at desc`, params);
  return rows.map(toGalleryItem);
}

export async function createGalleryItem(data) {
  const { columns, placeholders, values } = insertParts(data, GALLERY_COLUMNS);
  const row = await one(`insert into gallery_items (${columns}) values (${placeholders}) returning id`, values);
  return toGalleryItem(await one(`${GALLERY_SELECT} where g.id = $1`, [row.id]));
}

export async function updateGalleryItem(id, data) {
  const { clause, values, empty } = setParts(data, GALLERY_COLUMNS, 1);
  if (!empty) {
    const row = await one(`update gallery_items set ${clause} where id = $1 returning id`, [id, ...values]);
    if (!row) return null;
  }
  return toGalleryItem(await one(`${GALLERY_SELECT} where g.id = $1`, [id]));
}

export const deleteGalleryItem = async (id) => (await query('delete from gallery_items where id = $1', [id])).rowCount > 0;
