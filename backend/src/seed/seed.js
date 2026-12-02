/**
 * Seeds a complete, working demo: catalogue, templates, accounts, a gallery
 * rendered by the platform's own print engine, and orders driven through the
 * real services (quote → paid → proof → approval → print files → pipeline).
 *
 *   npm run seed            (refuses to run when NODE_ENV=production)
 */
import sharp from 'sharp';
import { instantiateTemplate } from '@pressworks/shared';
import { connectDatabase, disconnectDatabase, one, query } from '../db/index.js';
import { migrate, resetSchema } from '../db/migrate.js';
import { env } from '../config/env.js';
import { ASSET_KINDS, ROLES } from '../constants/index.js';
import * as catalog from '../repositories/catalog.js';
import * as orderRepo from '../repositories/orders.js';
import * as proofRepo from '../repositories/proofs.js';
import { renderDesignPng } from '../render/renderPng.js';
import { saveUpload } from '../services/assetService.js';
import { createUser } from '../services/authService.js';
import { createOrder, reorder } from '../services/orderService.js';
import { storage } from '../services/storageService.js';
import { markPaid } from '../services/paymentService.js';
import { advanceOrder } from '../services/pipelineService.js';
import { approveProof, requestChanges } from '../services/proofService.js';
import { DIVISIONS, PRODUCTS } from './catalog.js';

const DAY = 24 * 60 * 60 * 1000;

const ACCOUNTS = {
  admin: { name: 'Studio Admin', email: 'admin@pressworks.dev', password: 'Admin@12345', role: ROLES.ADMIN, company: 'Pressworks Ltd' },
  customer: {
    name: 'Alex Morgan',
    email: 'demo@pressworks.dev',
    password: 'Demo@12345',
    company: 'Northside Running Club',
    phone: '07700 900123',
    address: { line1: '4 Mill Lane', city: 'Leeds', postcode: 'LS6 2AB', country: 'United Kingdom' },
  },
  others: [
    { name: 'Sam Patel', email: 'sam@example.com', password: 'Customer@123', company: 'Hillside Honey Co.' },
    { name: 'Jamie Chen', email: 'jamie@example.com', password: 'Customer@123', company: 'Valley Enduro Club' },
    { name: 'Riya Kapoor', email: 'riya@example.com', password: 'Customer@123', company: 'Kapoor & Co Accountants' },
  ],
};

const fakeFile = (name, mimetype, buffer) => ({ originalname: name, mimetype, buffer, size: buffer.length });

function csvFor(columns, rows) {
  return Buffer.from([columns.join(','), ...rows.map((r) => columns.map((c) => r[c]).join(','))].join('\n'));
}

const FIRST = ['Ava', 'Ben', 'Chloe', 'Dev', 'Ella', 'Finn', 'Grace', 'Hari', 'Isla', 'Jack', 'Kira', 'Leo', 'Maya', 'Noah', 'Orla', 'Priya', 'Quinn', 'Rory', 'Sana', 'Theo'];
const LAST = ['Walsh', 'Okafor', 'Singh', 'Hughes', 'Novak', 'Brennan', 'Iqbal', 'Foster', 'Lund', 'Mehta'];
const runner = (i) => `${FIRST[i % FIRST.length]} ${LAST[(i * 7) % LAST.length]}`;

function designFromTemplate(product, template, size, overrides = {}) {
  const elements = instantiateTemplate(template, { ...size, safeMarginMm: product.print.safeMarginMm }).map((el) =>
    overrides[el.id] ? { ...el, ...overrides[el.id] } : el,
  );
  return { widthMm: size.widthMm, heightMm: size.heightMm, background: overrides.background ?? template.background, elements };
}

/** Composites flat artwork onto a studio backdrop so gallery tiles read as produced pieces. */
async function productShot(artworkPng, { cornerRadiusMm, widthMm, heightMm }, backdrop) {
  const W = 1200;
  const H = 900;
  const scale = Math.min((W * 0.72) / widthMm, (H * 0.72) / heightMm);
  const w = Math.round(widthMm * scale);
  const h = Math.round(heightMm * scale);
  const r = Math.round((cornerRadiusMm ?? 0) * scale);
  const x = Math.round((W - w) / 2);
  const y = Math.round((H - h) / 2);
  const art = await sharp(artworkPng).resize(w, h, { fit: 'fill' }).png().toBuffer();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <defs><filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="18"/></filter>
    <clipPath id="c"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/></clipPath></defs>
    <rect width="${W}" height="${H}" fill="${backdrop}"/>
    <rect x="${x + 10}" y="${y + 24}" width="${w}" height="${h}" rx="${r}" fill="#000" opacity="0.22" filter="url(#s)"/>
    <image href="data:image/png;base64,${art.toString('base64')}" x="${x}" y="${y}" width="${w}" height="${h}" clip-path="url(#c)"/>
  </svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 84 }).toBuffer();
}

const GALLERY = [
  { slug: 'race-bibs', template: 0, title: 'Northside 10K bibs', client: 'Northside Running Club', specs: '600 × A5 Tyvek · CSV merge', row: { bib: '1042', name: 'Ava Walsh' }, backdrop: '#dfe6df' },
  { slug: 'race-bibs', template: 1, title: 'Trail half marathon', client: 'Moorland Trail Events', specs: '350 × 180×120 synthetic', overrides: { event: { text: 'MOORLAND TRAIL HALF' } }, row: { bib: '207' }, backdrop: '#e6e1d6' },
  { slug: 'mtb-number-boards', template: 0, title: 'Valley Enduro round 3', client: 'Valley Enduro Club', specs: '120 × PP 1 mm boards', row: { number: '88' }, backdrop: '#d9dde3' },
  { slug: 'mtb-number-boards', template: 0, title: 'Downhill nationals plates', client: 'Ridgeline DH', specs: '80 × PVC 1.5 mm', overrides: { background: '#16181a', series: { text: 'RIDGELINE DH NATIONALS', color: '#ffd23f' }, number: { color: '#ffffff' }, bar: { fill: '#ffd23f' } }, row: { number: '7' }, backdrop: '#e4ddd2' },
  { slug: 'custom-stickers', template: 0, title: 'Coffee roaster badges', client: 'Kiln Coffee', specs: '1,000 × 76 mm matte vinyl', overrides: { title: { text: 'KILN' }, sub: { text: 'roasted in Leeds' }, ring: { fill: '#2f5d50' } }, backdrop: '#ece6da' },
  { slug: 'custom-stickers', template: 1, title: 'Brewery can labels', client: 'Saltmarsh Brewing', specs: '2,500 × 100×50 gloss', size: { widthMm: 100, heightMm: 50 }, overrides: { title: { text: 'SALTMARSH IPA' }, sub: { text: '6.2% · 440 ml' } }, backdrop: '#dde3e6' },
  { slug: 'roll-labels', template: 0, title: 'Honey jar labels', client: 'Hillside Honey Co.', specs: '3,000 × kraft roll', backdrop: '#e9e2d0' },
  { slug: 'self-inking-stamps', template: 0, title: 'Practice address stamp', client: 'Kapoor & Co', specs: '58 × 22 mm pre-inked', overrides: { company: { text: 'KAPOOR & CO ACCOUNTANTS' } }, backdrop: '#e3e3df' },
  { slug: 'trophy-plates', template: 0, title: 'Club awards night', client: 'Northside Running Club', specs: '42 × brushed brass, names merged', backdrop: '#ddd7cc' },
  { slug: 'acrylic-awards', template: 0, title: 'Ten-year service awards', client: 'Harbour Logistics', specs: '15 × 15 mm clear acrylic', backdrop: '#dfe4e8' },
  { slug: 'laser-cut-signs', template: 0, title: 'Makerspace door sign', client: 'The Workshop Leeds', specs: '450 × 200 birch ply', size: { widthMm: 450, heightMm: 200 }, backdrop: '#e7e1d5' },
  { slug: 'laser-cut-signs', template: 0, title: 'Café menu header', client: 'Tilly’s Kitchen', specs: '300 × 150 oak veneer', overrides: { name: { text: 'TILLY’S KITCHEN' }, sub: { text: 'Breakfast · Brunch · Bakes' } }, backdrop: '#e4dccd' },
];

async function waitForFiles(orderId, timeoutMs = 120000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const order = await orderRepo.find(orderId);
    if (['ready', 'failed'].includes(order.productionFiles.status)) return order.productionFiles.status;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Timed out waiting for print files');
}

async function backdate(orderId, daysAgo) {
  const at = new Date(Date.now() - daysAgo * DAY - Math.floor(Math.random() * 8) * 60 * 60 * 1000);
  await query('update orders set created_at = $2, paid_at = $3 where id = $1', [orderId, at, new Date(at.getTime() + 20 * 60 * 1000)]);
  await query('update order_stage_history set at = $2 where order_id = $1', [orderId, at]);
}

async function main() {
  if (env.isProduction && !process.argv.includes('--force')) {
    console.error('Refusing to seed a production database. Pass --force if you really mean it.');
    process.exit(1);
  }
  await connectDatabase();
  console.log('Resetting database and storage…');
  await resetSchema();
  await migrate();
  await storage.verify();
  await storage.clear();

  // Accounts
  const admin = await createUser(ACCOUNTS.admin);
  const demo = await createUser({ ...ACCOUNTS.customer, role: ROLES.CUSTOMER });
  const others = await Promise.all(ACCOUNTS.others.map((u) => createUser({ ...u, role: ROLES.CUSTOMER })));

  // Catalogue
  const divisions = new Map();
  for (const d of DIVISIONS) divisions.set(d.key, await catalog.createDivision(d));
  const products = new Map();
  for (const [index, { templates, division, ...data }] of PRODUCTS.entries()) {
    const product = await catalog.createProduct({ ...data, division: divisions.get(division)._id, sortOrder: index });
    const saved = [];
    for (const tpl of templates) saved.push(await catalog.createTemplate({ ...tpl, product: product._id }));
    products.set(product.slug, { product, templates: saved });
  }
  console.log(`Catalogue: ${divisions.size} divisions, ${products.size} products`);

  // Gallery — real output of the print engine, photographed on a backdrop
  for (const [index, item] of GALLERY.entries()) {
    const { product, templates } = products.get(item.slug);
    const size = item.size ?? { widthMm: product.sizing.defaultWidthMm, heightMm: product.sizing.defaultHeightMm };
    const design = designFromTemplate(product, templates[item.template], size, item.overrides);
    const png = await renderDesignPng(design, { dpi: 200, row: item.row });
    const shot = await productShot(png, { ...size, cornerRadiusMm: product.print.cornerRadiusMm }, item.backdrop);
    const asset = await saveUpload(fakeFile(`${item.slug}-${index}.jpg`, 'image/jpeg', shot), { owner: admin._id, kind: ASSET_KINDS.GALLERY });
    await catalog.createGalleryItem({ division: product.division._id, product: product._id, title: item.title, client: item.client, specs: item.specs, image: asset._id, sortOrder: index });
  }
  console.log(`Gallery: ${GALLERY.length} pieces rendered`);

  // Orders through the real pipeline
  const designOrder = async (customer, slug, { size, quantity, material, overrides, csvRows, notes, templateIndex = 0 }) => {
    const { product, templates } = products.get(slug);
    const dims = size ?? { widthMm: product.sizing.defaultWidthMm, heightMm: product.sizing.defaultHeightMm };
    const design = designFromTemplate(product, templates[templateIndex], dims, overrides);
    let variableDataId;
    if (csvRows) {
      const columns = Object.keys(csvRows[0]);
      const csv = await saveUpload(fakeFile('entries.csv', 'text/csv', csvFor(columns, csvRows)), { owner: customer._id, kind: ASSET_KINDS.CSV });
      variableDataId = String(csv._id);
    }
    return createOrder(customer, {
      productId: String(product._id),
      configuration: { ...dims, materialKey: material ?? product.materials[0].key, quantity: quantity ?? product.quantity.default },
      artwork: { source: 'designer', design, name: `${product.name} — ${customer.company ?? customer.name}` },
      variableDataId,
      notes,
    });
  };

  const pay = (order) => markPaid(order._id, { provider: 'demo', reference: `DEMO-SEED-${order.orderNumber}` });
  const approveLatest = async (order, customer) => {
    const proof = await proofRepo.latestForOrder(order._id);
    await approveProof(proof._id, customer, { ip: '127.0.0.1' });
    await waitForFiles(order._id);
  };
  const runTo = async (order, customer, stage) => {
    await pay(order);
    if (stage === 'proof') return;
    await approveLatest(order, customer);
    if (stage === 'approved') return;
    await advanceOrder(order._id, admin, { to: 'production', note: 'Scheduled on press 2' });
    if (stage === 'production') return;
    await advanceOrder(order._id, admin, { to: 'completed', note: 'Dispatched via courier' });
  };

  // History for reports: completed jobs spread over the last four weeks
  const history = [
    [others[0], 'roll-labels', { quantity: 1000, material: 'kraft' }, 26],
    [others[1], 'mtb-number-boards', { quantity: 120, csvRows: Array.from({ length: 120 }, (_, i) => ({ number: String(i + 1) })) }, 24],
    [others[2], 'self-inking-stamps', { quantity: 3, overrides: { company: { text: 'KAPOOR & CO ACCOUNTANTS' } } }, 21],
    [demo, 'trophy-plates', { quantity: 12 }, 19],
    [others[0], 'custom-stickers', { quantity: 500, overrides: { title: { text: 'HILLSIDE' } } }, 16],
    [others[2], 'laser-cut-signs', { quantity: 2 }, 13],
    [demo, 'acrylic-awards', { quantity: 6 }, 11],
    [others[1], 'custom-stickers', { quantity: 250, material: 'holographic' }, 9],
    [others[0], 'roll-labels', { quantity: 2000, material: 'polypropylene' }, 6],
    [others[2], 'trophy-plates', { quantity: 30, material: 'black-gold' }, 4],
  ];
  for (const [customer, slug, opts, daysAgo] of history) {
    const order = await designOrder(customer, slug, opts);
    await runTo(order, customer, 'completed');
    await backdate(order._id, daysAgo);
  }

  // Demo customer: one job in every interesting state
  const bibRows = Array.from({ length: 60 }, (_, i) => ({ bib: String(1001 + i), name: runner(i) }));
  const bibs = await designOrder(demo, 'race-bibs', { csvRows: bibRows, overrides: { event: { text: 'NORTHSIDE 10K · 2026' } }, notes: 'Pin holes in all four corners please.' });
  await runTo(bibs, demo, 'production');
  await backdate(bibs._id, 3);

  const stickers = await designOrder(demo, 'custom-stickers', { quantity: 250, overrides: { title: { text: 'NORTHSIDE' }, sub: { text: 'running club · est. 1998' } } });
  await runTo(stickers, demo, 'proof'); // proof v1 awaiting the customer's decision
  await backdate(stickers._id, 1);

  const boards = await designOrder(others[1], 'mtb-number-boards', { quantity: 60, csvRows: Array.from({ length: 60 }, (_, i) => ({ number: String(101 + i) })) });
  await runTo(boards, others[1], 'approved'); // files ready, waiting for admin to start production
  await backdate(boards._id, 2);

  const labels = await designOrder(others[0], 'roll-labels', { quantity: 750 });
  await pay(labels);
  const labelProof = await proofRepo.latestForOrder(labels._id);
  await requestChanges(labelProof._id, others[0], { message: 'Please change the weight to 454 g and use “Heather” as the variety.' });

  await designOrder(demo, 'self-inking-stamps', { quantity: 2, overrides: { company: { text: 'NORTHSIDE RUNNING CLUB' }, address: { text: '4 Mill Lane, Leeds LS6 2AB' } } }); // unpaid quote

  const trophyOriginal = await one("select id as _id from orders where customer_id = $1 and product_slug = 'trophy-plates' order by created_at limit 1", [demo._id]);
  const repeat = await reorder(trophyOriginal._id, demo);
  await pay(repeat); // reorder: approval carried over, files generated automatically
  await waitForFiles(repeat._id);

  const { count } = await one('select count(*)::int as count from orders');
  console.log(`Orders: ${count} created through the live pipeline`);
  console.log('\nDemo accounts');
  console.log(`  Admin     ${ACCOUNTS.admin.email} / ${ACCOUNTS.admin.password}`);
  console.log(`  Customer  ${ACCOUNTS.customer.email} / ${ACCOUNTS.customer.password}`);
  await disconnectDatabase();
}

main().catch(async (err) => {
  console.error(err);
  await disconnectDatabase();
  process.exit(1);
});
