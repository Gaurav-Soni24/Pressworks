/**
 * Row → API object mappers. The database is relational and snake_case; the API
 * (and the React app) speak in nested camelCase documents with an `_id`. Keeping
 * the translation here means services and controllers never touch raw rows.
 *
 * Joined data is passed in as a prefixed column set (e.g. `customer__name`) and
 * picked out with `pick()` so one query can return an order with its customer.
 */

const opt = (v) => (v === null || v === undefined ? undefined : v);

/** Extracts `prefix__col` columns from a joined row into a camelCase object. */
export function pick(row, prefix) {
  const out = {};
  let found = false;
  for (const [k, v] of Object.entries(row)) {
    if (!k.startsWith(`${prefix}__`)) continue;
    const key = k.slice(prefix.length + 2).replace(/_([a-z])/g, (_, c) => c.toUpperCase());
    out[key === 'id' ? '_id' : key] = v;
    if (v !== null) found = true;
  }
  return found ? out : null;
}

export function toUser(r, { withHash = false } = {}) {
  if (!r) return null;
  const user = {
    _id: r.id,
    name: r.name,
    email: r.email,
    role: r.role,
    company: opt(r.company),
    phone: opt(r.phone),
    address: r.address ?? {},
    marketingOptIn: r.marketing_opt_in,
    isActive: r.is_active,
    lastLoginAt: opt(r.last_login_at),
    passwordChangedAt: opt(r.password_changed_at),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
  if (withHash) Object.defineProperty(user, 'passwordHash', { value: r.password_hash, enumerable: false });
  return user;
}

/** How complete the profile is — surfaced on the customer dashboard. */
export function profileCompleteness(user) {
  const checks = [user.name, user.email, user.phone, user.company, user.address?.line1, user.address?.city, user.address?.postcode];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

export const toDivision = (r) =>
  r && {
    _id: r.id,
    key: r.key,
    name: r.name,
    tagline: opt(r.tagline),
    description: opt(r.description),
    sortOrder: r.sort_order,
    isActive: r.is_active,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    ...(r.product_count !== undefined && { productCount: r.product_count }),
  };

export function toProduct(r) {
  if (!r) return null;
  const division = pick(r, 'division');
  return {
    _id: r.id,
    division: division ?? r.division_id,
    name: r.name,
    slug: r.slug,
    summary: opt(r.summary),
    description: opt(r.description),
    highlights: r.highlights ?? [],
    turnaroundDays: r.turnaround_days,
    sizing: r.sizing,
    materials: r.materials,
    quantity: r.quantity,
    pricing: r.pricing,
    print: r.print,
    supportsVariableData: r.supports_variable_data,
    isActive: r.is_active,
    sortOrder: r.sort_order,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export const toTemplate = (r) =>
  r && {
    _id: r.id,
    product: r.product_id,
    name: r.name,
    group: r.group_name,
    background: r.background,
    elements: r.elements,
    isDefault: r.is_default,
    isActive: r.is_active,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };

export const toAsset = (r) =>
  r && {
    _id: r.id,
    owner: opt(r.owner_id),
    kind: r.kind,
    originalName: r.original_name,
    mimeType: r.mime_type,
    extension: r.extension,
    size: r.size_bytes,
    key: r.storage_key,
    widthPx: opt(r.width_px),
    heightPx: opt(r.height_px),
    isPublic: r.is_public,
    csv: r.csv_columns ? { columns: r.csv_columns, rowCount: r.csv_row_count } : undefined,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };

export function toDesign(r) {
  if (!r) return null;
  return {
    _id: r.id,
    owner: r.owner_id,
    product: r.product ?? r.product_id,
    name: r.name,
    widthMm: r.width_mm,
    heightMm: r.height_mm,
    background: r.background,
    elements: r.elements,
    materialKey: opt(r.material_key),
    quantity: opt(r.quantity),
    status: r.status,
    approvedAt: opt(r.approved_at),
    lastOrder: opt(r.last_order_id),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function toOrder(r, { history = [], files = [] } = {}) {
  if (!r) return null;
  const customer = pick(r, 'customer');
  const order = {
    _id: r.id,
    orderNumber: r.order_number,
    customer: customer ?? r.customer_id,
    product: r.product_id,
    productSnapshot: {
      name: r.product_name,
      slug: r.product_slug,
      divisionKey: r.division_key,
      divisionName: r.division_name,
      print: { bleedMm: r.bleed_mm, safeMarginMm: r.safe_margin_mm, dpi: r.dpi },
    },
    configuration: {
      widthMm: r.width_mm,
      heightMm: r.height_mm,
      orientation: opt(r.orientation),
      materialKey: r.material_key,
      materialLabel: opt(r.material_label),
      quantity: r.quantity,
    },
    pricing: {
      currency: r.currency,
      listUnitNet: r.list_unit_net,
      discountPct: Number(r.discount_pct),
      unitNet: r.unit_net,
      itemsNet: r.items_net,
      setupFee: r.setup_fee,
      subtotalNet: r.subtotal_net,
      vatRate: Number(r.vat_rate),
      vat: r.vat,
      total: r.total,
    },
    artwork: { source: r.artwork_source, design: opt(r.design_id), upload: opt(r.upload_asset_id) },
    variableData: r.variable_data_asset_id
      ? { asset: r.variable_data_asset_id, columns: r.variable_data_columns ?? [], rowCount: r.variable_data_rows }
      : undefined,
    stage: r.stage,
    stageHistory: history.map((h) => ({ stage: h.stage, at: h.at, by: opt(h.by_user_id), byName: opt(h.by_name), note: opt(h.note) })),
    payment: {
      provider: opt(r.payment_provider),
      status: r.payment_status,
      reference: opt(r.payment_reference),
      sessionId: opt(r.payment_session_id),
      paidAt: opt(r.paid_at),
    },
    currentProofVersion: r.current_proof_version,
    approvedProof: opt(r.approved_proof_id),
    productionFiles: {
      status: r.files_status,
      directory: opt(r.files_directory),
      generatedAt: opt(r.files_generated_at),
      error: opt(r.files_error),
      files: files.map((f) => ({ _id: f.id, kind: f.kind, label: opt(f.label), filename: f.filename, key: f.storage_key, size: f.size_bytes })),
    },
    customerNotes: opt(r.customer_notes),
    reorderOf: opt(r.reorder_of_id),
    completedAt: opt(r.completed_at),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
  order.readyForProduction = order.productionFiles.status === 'ready';
  return order;
}

export function toProof(r) {
  if (!r) return null;
  return {
    _id: r.id,
    order: r.order_id,
    version: r.version,
    source: r.source,
    design: opt(r.design),
    upload: pick(r, 'upload') ?? opt(r.upload_asset_id),
    previewKey: opt(r.preview_key),
    status: r.status,
    note: opt(r.note),
    createdBy: pick(r, 'creator') ?? opt(r.created_by),
    approvedBy: pick(r, 'approver') ?? opt(r.approved_by),
    approvedAt: opt(r.approved_at),
    approvedFromIp: opt(r.approved_from_ip),
    changeRequest: r.change_message ? { message: r.change_message, by: opt(r.change_by), at: opt(r.change_at) } : undefined,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function toGalleryItem(r) {
  if (!r) return null;
  return {
    _id: r.id,
    division: pick(r, 'division') ?? r.division_id,
    product: pick(r, 'product') ?? opt(r.product_id),
    title: r.title,
    client: opt(r.client),
    description: opt(r.description),
    specs: opt(r.specs),
    image: pick(r, 'image') ?? r.image_asset_id,
    isPublished: r.is_published,
    sortOrder: r.sort_order,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}
