-- =====================================================================
-- Pressworks — initial schema (PostgreSQL 15+ / Supabase)
--
-- Conventions
--   * Primary keys are UUIDs (gen_random_uuid(), built into Postgres 13+).
--   * Money is INTEGER pence. VAT rates are NUMERIC fractions (0.2 = 20 %).
--   * Physical sizes are DOUBLE PRECISION millimetres.
--   * Every table has created_at / updated_at; updated_at is maintained by a trigger.
--   * Groups of settings that are always read and written together and are
--     validated at the API edge (Zod) are JSONB: product sizing/materials/
--     pricing/print specs, artwork element lists, addresses.
--   * Anything that is filtered, joined, summed or reported on is a real column.
--   * Row Level Security is ON for every table with no policies: Supabase's
--     public REST API (anon/authenticated keys) can read nothing. The Express
--     API connects as the database owner, which bypasses RLS, and enforces
--     ownership and roles itself.
-- =====================================================================

create or replace function set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- Accounts
-- ---------------------------------------------------------------------
create table users (
  id                  uuid primary key default gen_random_uuid(),
  name                text not null check (char_length(name) between 1 and 80),
  email               text not null check (email = lower(email)),
  password_hash       text not null,
  role                text not null default 'customer' check (role in ('customer', 'admin')),
  company             text check (char_length(company) <= 120),
  phone               text check (char_length(phone) <= 30),
  address             jsonb not null default '{}'::jsonb,   -- { line1, line2, city, postcode, country }
  marketing_opt_in    boolean not null default false,
  is_active           boolean not null default true,
  last_login_at       timestamptz,
  password_changed_at timestamptz,                          -- tokens issued before this are rejected
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create unique index users_email_key on users (email);
create index users_role_idx on users (role);

-- ---------------------------------------------------------------------
-- Catalogue
-- ---------------------------------------------------------------------
create table divisions (
  id          uuid primary key default gen_random_uuid(),
  key         text not null unique check (key ~ '^[a-z0-9-]+$'),
  name        text not null,
  tagline     text,
  description text,
  sort_order  integer not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- One row models every size, material, orientation and quantity of a product
-- (parameter-driven, no SKU per dimension).
create table products (
  id                     uuid primary key default gen_random_uuid(),
  division_id            uuid not null references divisions (id) on delete restrict,
  name                   text not null,
  slug                   text not null unique check (slug ~ '^[a-z0-9-]+$'),
  summary                text,
  description            text,
  highlights             text[] not null default '{}',
  turnaround_days        integer not null default 5 check (turnaround_days > 0),
  sizing                 jsonb not null,   -- { minMm, maxMm, defaultWidthMm, defaultHeightMm, orientations[], presets[] }
  materials              jsonb not null,   -- [{ key, label, description, priceMultiplier }]
  quantity               jsonb not null,   -- { min, max, default }
  pricing                jsonb not null,   -- { currency, baseUnitPrice, pricePerCm2, minUnitPrice, setupFee, vatRate, volumeTiers[] }
  print                  jsonb not null,   -- { bleedMm, safeMarginMm, dpi, cornerRadiusMm }
  supports_variable_data boolean not null default false,
  is_active              boolean not null default true,
  sort_order             integer not null default 0,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  check (jsonb_typeof(materials) = 'array' and jsonb_array_length(materials) > 0)
);
create index products_division_idx on products (division_id);
create index products_active_idx on products (is_active, sort_order);

-- Template geometry is stored as 0–1 fractions of the safe print area, so one
-- template fits every custom size.
create table templates (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references products (id) on delete cascade,
  name        text not null,
  group_name  text not null default 'General',
  background  text not null default '#ffffff',
  elements    jsonb not null default '[]'::jsonb,
  is_default  boolean not null default false,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index templates_product_idx on templates (product_id);
-- At most one default template per product.
create unique index templates_one_default_per_product on templates (product_id) where is_default;

-- ---------------------------------------------------------------------
-- Files (metadata; the bytes live in cloud storage — Cloudinary)
-- ---------------------------------------------------------------------
create table assets (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid references users (id) on delete set null,
  kind          text not null check (kind in ('image', 'artwork', 'csv', 'gallery', 'proof')),
  original_name text not null,
  mime_type     text not null,
  extension     text not null,
  size_bytes    integer not null check (size_bytes >= 0),
  storage_key   text not null unique,
  width_px      integer,
  height_px     integer,
  is_public     boolean not null default false,
  csv_columns   text[],          -- parsed header of variable-data sheets
  csv_row_count integer,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index assets_owner_idx on assets (owner_id);

-- ---------------------------------------------------------------------
-- Saved designs
-- ---------------------------------------------------------------------
create table designs (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null references users (id) on delete cascade,
  product_id   uuid not null references products (id) on delete restrict,
  name         text not null,
  width_mm     double precision not null check (width_mm > 0),
  height_mm    double precision not null check (height_mm > 0),
  background   text not null default '#ffffff',
  elements     jsonb not null default '[]'::jsonb,
  material_key text,
  quantity     integer,
  status       text not null default 'draft' check (status in ('draft', 'approved')),
  approved_at  timestamptz,
  last_order_id uuid,            -- FK added after orders exists
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index designs_owner_updated_idx on designs (owner_id, updated_at desc);

-- ---------------------------------------------------------------------
-- Orders — one order is one production job
-- ---------------------------------------------------------------------
create sequence order_number_seq start 1;

create table orders (
  id                     uuid primary key default gen_random_uuid(),
  order_number           text not null unique,                       -- PW-000001
  customer_id            uuid not null references users (id) on delete restrict,
  product_id             uuid not null references products (id) on delete restrict,

  -- Snapshot of the product at order time: later catalogue edits never rewrite history.
  product_name           text not null,
  product_slug           text not null,
  division_key           text not null,
  division_name          text not null,
  bleed_mm               double precision not null,
  safe_margin_mm         double precision not null,
  dpi                    integer not null,

  -- Configuration
  width_mm               double precision not null,
  height_mm              double precision not null,
  orientation            text,
  material_key           text not null,
  material_label         text,
  quantity               integer not null check (quantity > 0),

  -- Price, computed server-side (integer pence)
  currency               text not null default 'GBP',
  list_unit_net          integer not null,
  discount_pct           numeric(5, 2) not null default 0,
  unit_net               integer not null,
  items_net              integer not null,
  setup_fee              integer not null default 0,
  subtotal_net           integer not null,
  vat_rate               numeric(5, 4) not null,
  vat                    integer not null,
  total                  integer not null,

  -- Artwork: either a saved design or an uploaded file
  artwork_source         text not null check (artwork_source in ('designer', 'upload')),
  design_id              uuid references designs (id) on delete set null,
  upload_asset_id        uuid references assets (id) on delete set null,

  -- Variable data (CSV merge)
  variable_data_asset_id uuid references assets (id) on delete set null,
  variable_data_columns  text[],
  variable_data_rows     integer,

  -- Pipeline
  stage                  text not null default 'quote'
                         check (stage in ('quote', 'order', 'artwork', 'proof', 'production', 'completed')),
  current_proof_version  integer not null default 0,
  approved_proof_id      uuid,   -- FK added after proofs exists

  -- Payment
  payment_provider       text,
  payment_status         text not null default 'unpaid' check (payment_status in ('unpaid', 'paid', 'refunded')),
  payment_reference      text,
  payment_session_id     text,
  paid_at                timestamptz,

  -- Production files: locked until a proof is approved (the approval gate)
  files_status           text not null default 'locked' check (files_status in ('locked', 'generating', 'ready', 'failed')),
  files_directory        text,
  files_generated_at     timestamptz,
  files_error            text,

  customer_notes         text check (char_length(customer_notes) <= 1000),
  reorder_of_id          uuid references orders (id) on delete set null,
  completed_at           timestamptz,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);
create index orders_customer_created_idx on orders (customer_id, created_at desc);
create index orders_stage_created_idx on orders (stage, created_at desc);
create index orders_created_idx on orders (created_at desc);
create index orders_division_idx on orders (division_key);
create index orders_paid_at_idx on orders (paid_at) where payment_status = 'paid';
create index orders_session_idx on orders (payment_session_id) where payment_session_id is not null;

alter table designs
  add constraint designs_last_order_fk foreign key (last_order_id) references orders (id) on delete set null;

-- Audit trail of every pipeline move.
create table order_stage_history (
  id         bigint generated always as identity primary key,
  order_id   uuid not null references orders (id) on delete cascade,
  stage      text not null,
  by_user_id uuid references users (id) on delete set null,
  note       text check (char_length(note) <= 500),
  at         timestamptz not null default now()
);
create index order_stage_history_order_idx on order_stage_history (order_id, at);

-- Generated production files (PDF / PNG / ZIP), named OrderID_ProductType_Date_*.
create table order_files (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null references orders (id) on delete cascade,
  kind        text not null check (kind in ('pdf', 'png', 'variable-zip', 'source')),
  label       text,
  filename    text not null,
  storage_key text not null,
  size_bytes  integer,
  created_at  timestamptz not null default now()
);
create index order_files_order_idx on order_files (order_id);

-- ---------------------------------------------------------------------
-- Proofs — immutable revisions v1, v2 … with the approval log
-- ---------------------------------------------------------------------
create table proofs (
  id                uuid primary key default gen_random_uuid(),
  order_id          uuid not null references orders (id) on delete cascade,
  version           integer not null check (version > 0),
  source            text not null check (source in ('designer', 'upload', 'admin', 'reorder')),
  design            jsonb,          -- frozen copy of the artwork for this revision
  upload_asset_id   uuid references assets (id) on delete set null,
  preview_key       text,           -- server-rendered PNG of this exact revision
  status            text not null default 'pending'
                    check (status in ('pending', 'approved', 'changes_requested', 'superseded')),
  note              text,
  created_by        uuid references users (id) on delete set null,
  approved_by       uuid references users (id) on delete set null,
  approved_at       timestamptz,
  approved_from_ip  text,
  change_message    text check (char_length(change_message) <= 1000),
  change_by         uuid references users (id) on delete set null,
  change_at         timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (order_id, version)
);

alter table orders
  add constraint orders_approved_proof_fk foreign key (approved_proof_id) references proofs (id) on delete set null;

-- ---------------------------------------------------------------------
-- Public gallery
-- ---------------------------------------------------------------------
create table gallery_items (
  id             uuid primary key default gen_random_uuid(),
  division_id    uuid not null references divisions (id) on delete cascade,
  product_id     uuid references products (id) on delete set null,
  title          text not null,
  client         text,
  description    text,
  specs          text,
  image_asset_id uuid not null references assets (id) on delete restrict,
  is_published   boolean not null default true,
  sort_order     integer not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index gallery_items_division_idx on gallery_items (division_id);

-- ---------------------------------------------------------------------
-- updated_at triggers + Row Level Security
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['users', 'divisions', 'products', 'templates', 'assets', 'designs', 'orders', 'proofs', 'gallery_items'] loop
    execute format('create trigger %I_updated_at before update on %I for each row execute function set_updated_at()', t, t);
  end loop;
  foreach t in array array['users', 'divisions', 'products', 'templates', 'assets', 'designs', 'orders',
                           'order_stage_history', 'order_files', 'proofs', 'gallery_items'] loop
    execute format('alter table %I enable row level security', t);
  end loop;
end;
$$;
