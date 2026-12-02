/**
 * Seed catalogue. Prices are integer pence, VAT-exclusive. Template geometry is
 * fractional (0–1 of the safe print area) so each template fits any custom size.
 */

const t = (id, props) => ({ id, type: 'text', rotation: 0, fontFamily: 'sans', fontWeight: 'bold', color: '#111111', align: 'center', tracking: 0, ...props });
const shape = (id, props) => ({ id, type: 'shape', rotation: 0, shape: 'rect', fill: '#111111', stroke: 'none', strokeWidth: 0, radius: 0, ...props });
const shrink = (minFontSize, maxFontSize, minTracking = -40) => ({ mode: 'shrink', minFontSize, maxFontSize, minTracking });

export const DIVISIONS = [
  { key: 'labels-stickers', name: 'Labels & Stickers', tagline: 'Die-cut, kiss-cut and roll labels for brands that ship.', sortOrder: 1 },
  { key: 'race-numbers', name: 'Race & Event Numbers', tagline: 'Tear-proof bibs, numbered from your entry list.', sortOrder: 2 },
  { key: 'mtb-boards', name: 'MTB Boards', tagline: 'Rigid bar boards that survive the descent.', sortOrder: 3 },
  { key: 'stamps', name: 'Stamps', tagline: 'Self-inking stamps, laser-engraved to the line.', sortOrder: 4 },
  { key: 'trophies', name: 'Trophies', tagline: 'Engraved plates and acrylic awards for every podium.', sortOrder: 5 },
  { key: 'laser-cut', name: 'Laser-Cut Work', tagline: 'Signs, shapes and panels cut from wood and acrylic.', sortOrder: 6 },
];

const standardTiers = [
  { minQty: 100, discountPct: 10 },
  { minQty: 250, discountPct: 15 },
  { minQty: 500, discountPct: 22 },
  { minQty: 1000, discountPct: 30 },
];

export const PRODUCTS = [
  {
    division: 'labels-stickers',
    slug: 'custom-stickers',
    name: 'Custom Vinyl Stickers',
    summary: 'Weatherproof die-cut vinyl in any size from 2 cm to 30 cm.',
    description: 'Printed on outdoor-grade vinyl with a scratch-resistant laminate. Ideal for packaging, laptops, bottles and giveaways.',
    highlights: ['Waterproof & UV resistant', 'Cut to any size', 'Free proof before printing'],
    turnaroundDays: 4,
    sizing: { minMm: 20, maxMm: 300, defaultWidthMm: 76, defaultHeightMm: 76, orientations: ['portrait', 'landscape'], presets: [{ label: '50 mm', widthMm: 50, heightMm: 50 }, { label: '76 mm', widthMm: 76, heightMm: 76 }, { label: '100 mm', widthMm: 100, heightMm: 100 }, { label: '100 × 50', widthMm: 100, heightMm: 50 }] },
    materials: [
      { key: 'gloss-vinyl', label: 'Gloss vinyl', description: 'Bright, punchy colour', priceMultiplier: 1 },
      { key: 'matte-vinyl', label: 'Matte vinyl', description: 'Glare-free premium finish', priceMultiplier: 1.05 },
      { key: 'clear-vinyl', label: 'Clear vinyl', description: 'Transparent background', priceMultiplier: 1.15 },
      { key: 'holographic', label: 'Holographic', description: 'Rainbow shift in the light', priceMultiplier: 1.6 },
    ],
    quantity: { min: 10, max: 10000, default: 100 },
    pricing: { baseUnitPrice: 8, pricePerCm2: 1.6, minUnitPrice: 12, setupFee: 0, vatRate: 0.2, volumeTiers: standardTiers },
    print: { bleedMm: 2, safeMarginMm: 3, dpi: 300, cornerRadiusMm: 4 },
    templates: [
      {
        name: 'Badge',
        group: 'Branding',
        background: '#ffffff',
        isDefault: true,
        elements: [
          shape('ring', { shape: 'ellipse', x: 0, y: 0, width: 1, height: 1, fill: '#e4572e' }),
          t('title', { text: 'HELLO', x: 0.1, y: 0.3, width: 0.8, height: 0.26, fontSize: 48, color: '#ffffff', fit: shrink(10, 48) }),
          t('sub', { text: 'small batch studio', x: 0.15, y: 0.58, width: 0.7, height: 0.12, fontSize: 14, fontWeight: 'normal', color: '#fff4e8', fit: shrink(6, 14) }),
        ],
      },
      {
        name: 'Rectangle label',
        group: 'Branding',
        background: '#16181a',
        elements: [
          t('title', { text: 'YOUR BRAND', x: 0.05, y: 0.3, width: 0.9, height: 0.3, fontSize: 40, color: '#ffd23f', fit: shrink(8, 40) }),
          t('sub', { text: 'est. 2026', x: 0.2, y: 0.62, width: 0.6, height: 0.12, fontSize: 12, fontWeight: 'normal', fontFamily: 'serif', color: '#f4f1ea', fit: shrink(6, 12) }),
        ],
      },
    ],
  },
  {
    division: 'labels-stickers',
    slug: 'roll-labels',
    name: 'Product Labels on Roll',
    summary: 'Machine-ready roll labels for jars, bottles and boxes.',
    description: 'Supplied on 76 mm cores for hand or machine application. Choose paper, kraft or durable polypropylene.',
    highlights: ['Machine or hand application', 'Food-safe adhesives', 'Variable data ready'],
    turnaroundDays: 5,
    sizing: { minMm: 20, maxMm: 200, defaultWidthMm: 90, defaultHeightMm: 55, orientations: ['portrait', 'landscape'], presets: [{ label: '90 × 55', widthMm: 90, heightMm: 55 }, { label: '60 × 40', widthMm: 60, heightMm: 40 }, { label: '100 × 70', widthMm: 100, heightMm: 70 }] },
    materials: [
      { key: 'gloss-paper', label: 'Gloss paper', description: 'Everyday labels', priceMultiplier: 1 },
      { key: 'kraft', label: 'Kraft paper', description: 'Natural, uncoated look', priceMultiplier: 1.1 },
      { key: 'polypropylene', label: 'White polypropylene', description: 'Oil and water resistant', priceMultiplier: 1.3 },
    ],
    quantity: { min: 100, max: 50000, default: 500 },
    pricing: { baseUnitPrice: 3, pricePerCm2: 0.35, minUnitPrice: 4, setupFee: 1500, vatRate: 0.2, volumeTiers: [{ minQty: 500, discountPct: 10 }, { minQty: 1000, discountPct: 18 }, { minQty: 5000, discountPct: 30 }] },
    print: { bleedMm: 2, safeMarginMm: 3, dpi: 300, cornerRadiusMm: 3 },
    supportsVariableData: true,
    templates: [
      {
        name: 'Jar label',
        group: 'Food & drink',
        background: '#f4ead5',
        isDefault: true,
        elements: [
          t('brand', { text: 'HILLSIDE HONEY', x: 0, y: 0.08, width: 1, height: 0.3, fontSize: 28, fontFamily: 'serif', color: '#3a2a12', fit: shrink(8, 28, -60) }),
          shape('rule', { x: 0.3, y: 0.45, width: 0.4, height: 0.02, fill: '#c98a2b' }),
          t('variety', { text: 'Wildflower · 340 g', x: 0.05, y: 0.55, width: 0.9, height: 0.18, fontSize: 14, fontWeight: 'normal', color: '#3a2a12', fit: shrink(6, 14) }),
          t('batch', { text: 'Batch 001', x: 0.2, y: 0.78, width: 0.6, height: 0.14, fontSize: 9, fontFamily: 'mono', fontWeight: 'normal', color: '#6b5a3a', fit: shrink(5, 9) }),
        ],
      },
    ],
  },
  {
    division: 'race-numbers',
    slug: 'race-bibs',
    name: 'Race Bibs',
    summary: 'Tear-proof Tyvek bibs, sequentially numbered from your CSV entry list.',
    description: 'Upload your entry list and every bib is generated automatically — names and numbers fitted to the print area, no manual tweaking.',
    highlights: ['CSV variable-data merge', 'Tear-proof and rain-proof', 'Pre-punched pin holes'],
    turnaroundDays: 5,
    sizing: { minMm: 100, maxMm: 300, defaultWidthMm: 210, defaultHeightMm: 148, orientations: ['landscape'], presets: [{ label: 'A5 (210 × 148)', widthMm: 210, heightMm: 148 }, { label: 'Compact (180 × 120)', widthMm: 180, heightMm: 120 }, { label: 'A4 (297 × 210)', widthMm: 297, heightMm: 210 }] },
    materials: [
      { key: 'tyvek', label: 'Tyvek', description: 'Tear-proof, water-resistant', priceMultiplier: 1 },
      { key: 'synthetic-paper', label: 'Synthetic paper', description: 'Water-resistant, economical', priceMultiplier: 0.85 },
    ],
    quantity: { min: 10, max: 5000, default: 200 },
    pricing: { baseUnitPrice: 25, pricePerCm2: 0.15, minUnitPrice: 35, setupFee: 2500, vatRate: 0.2, volumeTiers: [{ minQty: 100, discountPct: 10 }, { minQty: 250, discountPct: 15 }, { minQty: 500, discountPct: 20 }, { minQty: 1000, discountPct: 28 }] },
    print: { bleedMm: 3, safeMarginMm: 6, dpi: 300, cornerRadiusMm: 0 },
    supportsVariableData: true,
    templates: [
      {
        name: 'Numbered bib with name',
        group: 'Running',
        background: '#ffd23f',
        isDefault: true,
        elements: [
          shape('band', { x: 0, y: 0, width: 1, height: 0.2, fill: '#16181a', radius: 2 }),
          t('event', { text: 'CITY 10K · 2026', x: 0.03, y: 0.02, width: 0.94, height: 0.16, fontSize: 30, color: '#ffffff', fit: shrink(8, 30) }),
          t('bib', { text: '{{bib}}', x: 0.04, y: 0.25, width: 0.92, height: 0.52, fontSize: 260, color: '#16181a', fit: shrink(40, 260, -60) }),
          t('name', { text: '{{name}}', x: 0.1, y: 0.8, width: 0.8, height: 0.16, fontSize: 30, color: '#16181a', fit: shrink(8, 30, -40) }),
        ],
      },
      {
        name: 'Number only',
        group: 'Running',
        background: '#ffffff',
        elements: [
          t('event', { text: 'TRAIL HALF', x: 0.05, y: 0.02, width: 0.9, height: 0.14, fontSize: 24, color: '#e4572e', fit: shrink(8, 24) }),
          t('bib', { text: '{{bib}}', x: 0.04, y: 0.2, width: 0.92, height: 0.62, fontSize: 300, color: '#16181a', fit: shrink(40, 300, -60) }),
          shape('base', { x: 0, y: 0.88, width: 1, height: 0.12, fill: '#e4572e' }),
        ],
      },
    ],
  },
  {
    division: 'mtb-boards',
    slug: 'mtb-number-boards',
    name: 'MTB Number Boards',
    summary: 'Rigid handlebar boards with cable-tie slots, numbered per rider.',
    description: 'Printed direct to rigid polypropylene or PVC with rounded corners. Supply a rider list and each board is numbered automatically.',
    highlights: ['Mud-proof rigid stock', 'Rounded corners & tie slots', 'Per-rider numbering'],
    turnaroundDays: 6,
    sizing: { minMm: 150, maxMm: 300, defaultWidthMm: 230, defaultHeightMm: 180, orientations: ['landscape', 'portrait'], presets: [{ label: 'Enduro (230 × 180)', widthMm: 230, heightMm: 180 }, { label: 'XC (200 × 150)', widthMm: 200, heightMm: 150 }, { label: 'DH (260 × 210)', widthMm: 260, heightMm: 210 }] },
    materials: [
      { key: 'polypropylene-1mm', label: 'Polypropylene 1 mm', description: 'Flexible and near-unbreakable', priceMultiplier: 1 },
      { key: 'correx-3mm', label: 'Correx 3 mm', description: 'Light, rigid, economical', priceMultiplier: 0.9 },
      { key: 'pvc-1-5mm', label: 'PVC 1.5 mm', description: 'Premium rigid finish', priceMultiplier: 1.3 },
    ],
    quantity: { min: 5, max: 2000, default: 100 },
    pricing: { baseUnitPrice: 120, pricePerCm2: 0.9, minUnitPrice: 180, setupFee: 2000, vatRate: 0.2, volumeTiers: [{ minQty: 50, discountPct: 10 }, { minQty: 100, discountPct: 15 }, { minQty: 250, discountPct: 22 }] },
    print: { bleedMm: 3, safeMarginMm: 12, dpi: 300, cornerRadiusMm: 18 },
    supportsVariableData: true,
    templates: [
      {
        name: 'Enduro board',
        group: 'Cycling',
        background: '#ffffff',
        isDefault: true,
        elements: [
          t('series', { text: 'ENDURO SERIES · RD 3', x: 0, y: 0, width: 1, height: 0.14, fontSize: 22, color: '#e4572e', fit: shrink(8, 22) }),
          t('number', { text: '{{number}}', x: 0, y: 0.17, width: 1, height: 0.66, fontSize: 320, color: '#16181a', fit: shrink(60, 320, -80) }),
          shape('bar', { x: 0, y: 0.88, width: 1, height: 0.12, fill: '#16181a', radius: 2 }),
        ],
      },
    ],
  },
  {
    division: 'stamps',
    slug: 'self-inking-stamps',
    name: 'Self-Inking Stamps',
    summary: 'Crisp laser-engraved rubber in a self-inking mount.',
    description: 'Address, company and signature stamps engraved at 600 dpi. Each mount gives thousands of impressions before re-inking.',
    highlights: ['600 dpi laser engraving', 'Thousands of impressions', 'Black, blue or red ink'],
    turnaroundDays: 3,
    sizing: { minMm: 10, maxMm: 80, defaultWidthMm: 58, defaultHeightMm: 22, orientations: ['landscape', 'portrait'], presets: [{ label: '38 × 14', widthMm: 38, heightMm: 14 }, { label: '58 × 22', widthMm: 58, heightMm: 22 }, { label: '70 × 25', widthMm: 70, heightMm: 25 }] },
    materials: [
      { key: 'standard', label: 'Standard self-inking', description: 'Office everyday', priceMultiplier: 1 },
      { key: 'pre-inked', label: 'Pre-inked (flash)', description: 'Ultra-sharp, 50k impressions', priceMultiplier: 1.35 },
      { key: 'heavy-duty', label: 'Heavy-duty metal', description: 'For high-volume desks', priceMultiplier: 1.6 },
    ],
    quantity: { min: 1, max: 200, default: 1 },
    pricing: { baseUnitPrice: 900, pricePerCm2: 40, minUnitPrice: 1100, setupFee: 0, vatRate: 0.2, volumeTiers: [{ minQty: 5, discountPct: 8 }, { minQty: 10, discountPct: 12 }, { minQty: 25, discountPct: 18 }] },
    print: { bleedMm: 0, safeMarginMm: 1.5, dpi: 600, cornerRadiusMm: 1 },
    templates: [
      {
        name: 'Address stamp',
        group: 'Office',
        background: '#ffffff',
        isDefault: true,
        elements: [
          shape('border', { x: 0, y: 0, width: 1, height: 1, fill: 'none', stroke: '#1f3a93', strokeWidth: 0.6, radius: 1 }),
          t('company', { text: 'ACME TRADING LTD', x: 0.04, y: 0.1, width: 0.92, height: 0.36, fontSize: 14, color: '#1f3a93', fit: shrink(5, 14) }),
          t('address', { text: '12 Foundry Yard, Leeds LS9 8AA', x: 0.04, y: 0.52, width: 0.92, height: 0.36, fontSize: 9, fontWeight: 'normal', color: '#1f3a93', fit: shrink(4, 9) }),
        ],
      },
    ],
  },
  {
    division: 'trophies',
    slug: 'trophy-plates',
    name: 'Engraved Trophy Plates',
    summary: 'Brushed-metal plates engraved with names, titles and years.',
    description: 'Self-adhesive engraved plates for cups, shields and plaques. Upload a winners list to engrave a whole presentation night at once.',
    highlights: ['Laser engraved, never fades', 'Self-adhesive backing', 'Winners list merge'],
    turnaroundDays: 3,
    sizing: { minMm: 15, maxMm: 200, defaultWidthMm: 80, defaultHeightMm: 25, orientations: ['landscape'], presets: [{ label: '60 × 20', widthMm: 60, heightMm: 20 }, { label: '80 × 25', widthMm: 80, heightMm: 25 }, { label: '100 × 35', widthMm: 100, heightMm: 35 }] },
    materials: [
      { key: 'brushed-brass', label: 'Brushed brass', description: 'Classic gold tone', priceMultiplier: 1 },
      { key: 'brushed-silver', label: 'Brushed silver', description: 'Anodised aluminium', priceMultiplier: 0.9 },
      { key: 'black-gold', label: 'Black & gold', description: 'High-contrast engraving', priceMultiplier: 1.1 },
    ],
    quantity: { min: 1, max: 500, default: 10 },
    pricing: { baseUnitPrice: 350, pricePerCm2: 20, minUnitPrice: 400, setupFee: 0, vatRate: 0.2, volumeTiers: [{ minQty: 10, discountPct: 10 }, { minQty: 25, discountPct: 15 }, { minQty: 50, discountPct: 20 }] },
    print: { bleedMm: 0, safeMarginMm: 2, dpi: 600, cornerRadiusMm: 2 },
    supportsVariableData: true,
    templates: [
      {
        name: 'Award plate',
        group: 'Awards',
        background: '#c9a646',
        isDefault: true,
        elements: [
          t('award', { text: 'PLAYER OF THE SEASON', x: 0.02, y: 0.02, width: 0.96, height: 0.3, fontSize: 11, color: '#2b2108', fit: shrink(4, 11) }),
          t('name', { text: 'Jordan Ellis', x: 0.02, y: 0.36, width: 0.96, height: 0.36, fontSize: 18, fontFamily: 'serif', fontWeight: 'normal', color: '#2b2108', fit: shrink(5, 18, -60) }),
          t('year', { text: '2026', x: 0.3, y: 0.76, width: 0.4, height: 0.22, fontSize: 8, fontWeight: 'normal', color: '#2b2108', fit: shrink(4, 8) }),
        ],
      },
    ],
  },
  {
    division: 'trophies',
    slug: 'acrylic-awards',
    name: 'Acrylic Award Blocks',
    summary: 'Free-standing optical acrylic with UV-printed artwork.',
    description: 'Polished-edge acrylic blocks printed with white underbase for vivid colour. Ideal for corporate awards and milestones.',
    highlights: ['10 or 15 mm optical acrylic', 'Polished edges', 'Presentation box included'],
    turnaroundDays: 7,
    sizing: { minMm: 80, maxMm: 250, defaultWidthMm: 120, defaultHeightMm: 160, orientations: ['portrait', 'landscape'], presets: [{ label: '100 × 150', widthMm: 100, heightMm: 150 }, { label: '120 × 160', widthMm: 120, heightMm: 160 }, { label: '150 × 200', widthMm: 150, heightMm: 200 }] },
    materials: [
      { key: 'clear-10mm', label: 'Clear acrylic 10 mm', description: 'Crystal clear', priceMultiplier: 1 },
      { key: 'clear-15mm', label: 'Clear acrylic 15 mm', description: 'Heavier, premium feel', priceMultiplier: 1.35 },
      { key: 'frosted-10mm', label: 'Frosted acrylic 10 mm', description: 'Soft satin finish', priceMultiplier: 1.15 },
    ],
    quantity: { min: 1, max: 200, default: 5 },
    pricing: { baseUnitPrice: 1800, pricePerCm2: 6, minUnitPrice: 2400, setupFee: 0, vatRate: 0.2, volumeTiers: [{ minQty: 10, discountPct: 10 }, { minQty: 25, discountPct: 15 }] },
    print: { bleedMm: 0, safeMarginMm: 8, dpi: 300, cornerRadiusMm: 0 },
    templates: [
      {
        name: 'Milestone award',
        group: 'Corporate',
        background: '#eef3f6',
        isDefault: true,
        elements: [
          shape('mark', { shape: 'ellipse', x: 0.35, y: 0.05, width: 0.3, height: 0.22, fill: '#e4572e' }),
          t('title', { text: 'EXCELLENCE AWARD', x: 0, y: 0.34, width: 1, height: 0.12, fontSize: 18, color: '#16181a', fit: shrink(6, 18) }),
          t('name', { text: 'Priya Sharma', x: 0, y: 0.5, width: 1, height: 0.14, fontSize: 22, fontFamily: 'serif', fontWeight: 'normal', color: '#16181a', fit: shrink(8, 22) }),
          t('note', { text: 'Ten years of outstanding service', x: 0, y: 0.7, width: 1, height: 0.08, fontSize: 10, fontWeight: 'normal', color: '#3b3f44', fit: shrink(5, 10) }),
          t('year', { text: '2026', x: 0.3, y: 0.86, width: 0.4, height: 0.08, fontSize: 10, fontFamily: 'mono', fontWeight: 'normal', color: '#3b3f44', fit: shrink(5, 10) }),
        ],
      },
    ],
  },
  {
    division: 'laser-cut',
    slug: 'laser-cut-signs',
    name: 'Laser-Cut Signs',
    summary: 'Wood and acrylic signs, cut and engraved to any size.',
    description: 'Door signs, shopfront panels and event signage — engraved or UV-printed then laser-cut to shape.',
    highlights: ['Birch, oak or acrylic', 'Engraved or printed', 'Wall fixings included'],
    turnaroundDays: 6,
    sizing: { minMm: 50, maxMm: 600, defaultWidthMm: 300, defaultHeightMm: 150, orientations: ['landscape', 'portrait'], presets: [{ label: '200 × 100', widthMm: 200, heightMm: 100 }, { label: '300 × 150', widthMm: 300, heightMm: 150 }, { label: '450 × 200', widthMm: 450, heightMm: 200 }] },
    materials: [
      { key: 'birch-3mm', label: 'Birch ply 3 mm', description: 'Warm natural grain', priceMultiplier: 1 },
      { key: 'acrylic-3mm', label: 'Acrylic 3 mm', description: 'Gloss colours', priceMultiplier: 1.4 },
      { key: 'oak-veneer', label: 'Oak veneer 4 mm', description: 'Premium hardwood face', priceMultiplier: 1.6 },
    ],
    quantity: { min: 1, max: 500, default: 2 },
    pricing: { baseUnitPrice: 400, pricePerCm2: 3.5, minUnitPrice: 900, setupFee: 1500, vatRate: 0.2, volumeTiers: [{ minQty: 10, discountPct: 8 }, { minQty: 25, discountPct: 12 }, { minQty: 50, discountPct: 18 }] },
    print: { bleedMm: 0, safeMarginMm: 6, dpi: 300, cornerRadiusMm: 6 },
    templates: [
      {
        name: 'Workshop sign',
        group: 'Signage',
        background: '#d9b98c',
        isDefault: true,
        elements: [
          shape('frame', { x: 0, y: 0, width: 1, height: 1, fill: 'none', stroke: '#4a2f16', strokeWidth: 2, radius: 4 }),
          t('name', { text: 'THE WORKSHOP', x: 0.05, y: 0.2, width: 0.9, height: 0.38, fontSize: 72, color: '#4a2f16', fit: shrink(12, 72, -40) }),
          t('sub', { text: 'Makers welcome · Est. 2026', x: 0.1, y: 0.64, width: 0.8, height: 0.16, fontSize: 20, fontFamily: 'serif', fontWeight: 'normal', color: '#4a2f16', fit: shrink(6, 20) }),
        ],
      },
    ],
  },
];
