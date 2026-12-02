import fs from 'node:fs/promises';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/db/index.js';
import { migrate, resetSchema } from '../src/db/migrate.js';
import { env } from '../src/config/env.js';
import * as catalog from '../src/repositories/catalog.js';
import * as orders from '../src/repositories/orders.js';
import { createUser } from '../src/services/authService.js';

const app = createApp();
let product;
let admin;
let customer;
let stranger;

const configuration = { widthMm: 200, heightMm: 140, materialKey: 'tyvek', quantity: 120 };
const insideDesign = (text = 'CITY 10K') => ({
  widthMm: 200,
  heightMm: 140,
  background: '#ffffff',
  elements: [{ id: 't1', type: 'text', text, x: 10, y: 10, width: 180, height: 40, fontSize: 60, fontFamily: 'sans', fontWeight: 'bold', color: '#111111', align: 'center', fit: { mode: 'shrink', minFontSize: 8, maxFontSize: 60 } }],
});

async function waitForFiles(orderId) {
  for (let i = 0; i < 200; i += 1) {
    const order = await orders.find(orderId);
    if (['ready', 'failed'].includes(order.productionFiles.status)) return order;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('files never generated');
}

async function signUp(agent, email) {
  const res = await agent.post('/api/auth/register').send({ name: 'Test Runner', email, password: 'Passw0rd!', role: 'admin' });
  expect(res.status).toBe(201);
  return res.body.data.user;
}

beforeAll(async () => {
  await connectDatabase();
  await resetSchema();
  await migrate();
  await fs.rm(env.STORAGE_DIR, { recursive: true, force: true });
  const division = await catalog.createDivision({ key: 'race-numbers', name: 'Race & Event Numbers' });
  product = await catalog.createProduct({
    division: division._id,
    name: 'Race Bibs',
    slug: 'race-bibs',
    sizing: { minMm: 100, maxMm: 300, defaultWidthMm: 200, defaultHeightMm: 140, orientations: ['landscape'] },
    materials: [{ key: 'tyvek', label: 'Tyvek', priceMultiplier: 1 }],
    quantity: { min: 10, max: 5000, default: 100 },
    pricing: { baseUnitPrice: 25, pricePerCm2: 0.15, minUnitPrice: 35, setupFee: 2500, vatRate: 0.2, volumeTiers: [{ minQty: 100, discountPct: 10 }] },
    print: { bleedMm: 3, safeMarginMm: 6, dpi: 150 },
    supportsVariableData: true,
  });
  await createUser({ name: 'Admin', email: 'admin@test.dev', password: 'Admin@12345', role: 'admin' });

  admin = request.agent(app);
  await admin.post('/api/auth/login').send({ email: 'admin@test.dev', password: 'Admin@12345' }).expect(200);
  customer = request.agent(app);
  stranger = request.agent(app);
});

afterAll(async () => {
  await disconnectDatabase();
  await fs.rm(env.STORAGE_DIR, { recursive: true, force: true });
});

describe('authentication & roles', () => {
  it('registers a customer and ignores a role sent by the client', async () => {
    const user = await signUp(customer, 'runner@test.dev');
    expect(user.role).toBe('customer');
    expect(user.password).toBeUndefined();
    await signUp(stranger, 'stranger@test.dev');
  });

  it('rejects a duplicate email and a wrong password with safe messages', async () => {
    const dup = await request(app).post('/api/auth/register').send({ name: 'Again', email: 'runner@test.dev', password: 'Passw0rd!' });
    expect(dup.status).toBe(409);
    const bad = await request(app).post('/api/auth/login').send({ email: 'runner@test.dev', password: 'wrong-pass1' });
    expect(bad.status).toBe(401);
    expect(bad.body.message).toBe('Email or password is incorrect');
  });

  it('blocks NoSQL operator injection at the validation layer', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: { $gt: '' }, password: 'x' });
    expect(res.status).toBe(422);
  });

  it('keeps the admin console behind the admin role', async () => {
    await request(app).get('/api/admin/jobs').expect(401);
    await customer.get('/api/admin/jobs').expect(403);
    await admin.get('/api/admin/jobs').expect(200);
  });
});

describe('pricing', () => {
  it('returns the server-side quote with the volume discount applied', async () => {
    const res = await request(app).post('/api/pricing/quote').send({ productId: String(product._id), configuration }).expect(200);
    expect(res.body.data.discountPct).toBe(10);
    expect(res.body.data.total).toBe(res.body.data.subtotalNet + res.body.data.vat);
  });

  it('rejects sizes outside the product parameters', async () => {
    const res = await request(app).post('/api/pricing/quote').send({ productId: String(product._id), configuration: { ...configuration, widthMm: 900 } });
    expect(res.status).toBe(422);
  });
});

describe('order → proof → approval gate → print files', () => {
  let orderId;

  it('refuses artwork outside the print area', async () => {
    const design = insideDesign();
    design.elements[0].x = 1; // crosses the 6 mm safe margin
    const res = await customer.post('/api/orders').send({ productId: String(product._id), configuration, artwork: { source: 'designer', design } });
    expect(res.status).toBe(422);
  });

  it('requires a CSV when the design uses {{placeholders}}', async () => {
    const res = await customer.post('/api/orders').send({ productId: String(product._id), configuration, artwork: { source: 'designer', design: insideDesign('{{bib}}') } });
    expect(res.status).toBe(422);
    expect(res.body.message).toContain('{{bib}}');
  });

  it('creates a variable-data quote whose quantity follows the CSV rows', async () => {
    const rows = Array.from({ length: 12 }, (_, i) => `${i + 1},Runner ${i + 1}`);
    const sheet = Buffer.from(['bib,name', ...rows].join('\n'));
    const csv = await customer.post('/api/assets?kind=csv').attach('file', sheet, { filename: 'entries.csv', contentType: 'text/csv' });
    expect(csv.status).toBe(201);
    const res = await customer.post('/api/orders').send({
      productId: String(product._id),
      configuration,
      artwork: { source: 'designer', design: insideDesign('{{bib}}') },
      variableDataId: csv.body.data._id,
    });
    expect(res.status).toBe(201);
    expect(res.body.data.stage).toBe('quote');
    expect(res.body.data.configuration.quantity).toBe(12);
    orderId = res.body.data._id;
  });

  it('hides one customer’s order from another', async () => {
    await stranger.get(`/api/orders/${orderId}`).expect(404);
  });

  it('issues proof v1 on payment and keeps files locked until approval', async () => {
    await customer.post(`/api/orders/${orderId}/pay/demo`).expect(200);
    const order = await customer.get(`/api/orders/${orderId}`).expect(200);
    expect(order.body.data.stage).toBe('proof');
    expect(order.body.data.productionFiles.status).toBe('locked');
    expect(order.body.data.productionFiles.files).toBeUndefined(); // customers never see production files

    const blocked = await admin.post(`/api/admin/jobs/${orderId}/advance`).send({ to: 'production' });
    expect(blocked.status).toBe(409);
  });

  it('records change requests and versions the next proof as v2', async () => {
    const proofs = await customer.get(`/api/orders/${orderId}/proofs`).expect(200);
    await customer.post(`/api/proofs/${proofs.body.data[0]._id}/request-changes`).send({ message: 'Make the number larger please' }).expect(200);
    const revision = await customer.post(`/api/orders/${orderId}/proofs`).send({ design: insideDesign('#{{bib}}') });
    expect(revision.status).toBe(201);
    expect(revision.body.data.version).toBe(2);
  });

  it('only lets the owner approve, then generates one artwork file per CSV row', async () => {
    const proofs = await customer.get(`/api/orders/${orderId}/proofs`).expect(200);
    const latest = proofs.body.data[0];
    await stranger.post(`/api/proofs/${latest._id}/approve`).expect(404);
    await admin.post(`/api/proofs/${latest._id}/approve`).expect(403);
    await customer.post(`/api/proofs/${latest._id}/approve`).expect(200);

    const order = await waitForFiles(orderId);
    expect(order.productionFiles.status).toBe('ready');
    expect(order.productionFiles.files.map((f) => f.kind).sort()).toEqual(['pdf', 'png', 'variable-zip']);
    expect(order.productionFiles.directory).toMatch(/PW-\d{6}_race-numbers_\d{4}-\d{2}-\d{2}_Output$/);

    const file = order.productionFiles.files.find((f) => f.kind === 'pdf');
    const download = await admin.get(`/api/admin/jobs/${orderId}/files/${file._id}`).buffer(true).parse((res, cb) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => cb(null, Buffer.concat(chunks)));
    });
    expect(download.status).toBe(200);
    expect(download.body.subarray(0, 4).toString()).toBe('%PDF');
    await customer.get(`/api/admin/jobs/${orderId}/files/${file._id}`).expect(403);
  });

  it('advances through production to completed and exposes the invoice', async () => {
    await admin.post(`/api/admin/jobs/${orderId}/advance`).send({ to: 'production' }).expect(200);
    await admin.post(`/api/admin/jobs/${orderId}/advance`).send({ to: 'quote' }).expect(409);
    await admin.post(`/api/admin/jobs/${orderId}/advance`).send({ to: 'completed' }).expect(200);
    const invoice = await customer.get(`/api/orders/${orderId}/invoice`);
    expect(invoice.status).toBe(200);
    expect(invoice.headers['content-type']).toContain('application/pdf');
  });

  it('reorders in one click with the approval carried over', async () => {
    const res = await customer.post(`/api/orders/${orderId}/reorder`).expect(201);
    const reorderId = res.body.data._id;
    await customer.post(`/api/orders/${reorderId}/pay/demo`).expect(200);
    const order = await waitForFiles(reorderId);
    expect(order.approvedProof).toBeTruthy();
    expect(order.productionFiles.status).toBe('ready');
    expect(String(order.reorderOf)).toBe(orderId);
  });
});
