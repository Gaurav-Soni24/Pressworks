import { calculatePrice, validateConfiguration } from '@pressworks/shared';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, ArrowUpRight, FileCheck2, Layers, Printer, Ruler } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { DivisionGlyph } from '@/components/shared/Brand';
import { PriceSummary } from '@/components/shared/PriceSummary';
import { Alert, Button, ErrorState, Field, Select, Skeleton } from '@/components/ui';
import { cn } from '@/lib/cn';
import { keys } from '@/lib/queryClient';
import { catalogApi } from '@/services';
import { ConfiguratorControls } from '../components/ConfiguratorControls';
import { GalleryGrid } from '../components/GalleryGrid';
import { useWorkImages } from '../hooks/useWorkImages';
import { configToParams, initialConfiguration } from '../lib';

export default function HomePage() {
  const { hash } = useLocation();
  // Header links to /#calculator; scroll once the section exists.
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [hash]);

  return (
    <>
      <Hero />
      <DivisionHub />
      <HowItWorks />
      <Calculator />
      <GalleryTeaser />
    </>
  );
}

function Hero() {
  const work = useWorkImages();
  const shots = work.shots.slice(0, 3);
  return (
    <section className="relative overflow-hidden border-b border-line">
      <div className="bg-blueprint absolute inset-0 opacity-50 [mask-image:linear-gradient(to_bottom,black,transparent_80%)]" aria-hidden />
      <div className="container-page relative grid items-center gap-12 py-14 sm:py-20 lg:grid-cols-12 lg:gap-8 lg:py-24">
        <div className="animate-rise lg:col-span-6">
          <p className="eyebrow-rule">Print · Engrave · Cut</p>
          <h1 className="mt-5 text-display-1 font-semibold">
            Made to measure,
            <br />
            <span className="text-accent">proofed before press.</span>
          </h1>
          <p className="mt-6 max-w-lg text-base text-ink-2 sm:text-lg">
            Labels, race numbers, MTB boards, stamps, trophies and laser-cut work. Size it to the millimetre, see the price instantly, design inside the real print area.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button as={Link} to="/shop" variant="primary" size="lg" iconRight={ArrowRight}>
              Start an order
            </Button>
            <Button as="a" href="#calculator" variant="secondary" size="lg">
              Get an instant price
            </Button>
          </div>
          <dl className="mt-10 grid max-w-lg grid-cols-3 gap-4 border-t border-line-strong pt-5">
            {[
              ['6', 'print divisions'],
              ['1 mm', 'sizing steps'],
              ['v1 → vN', 'versioned proofs'],
            ].map(([value, label]) => (
              <div key={label} className="flex flex-col-reverse">
                <dt className="mt-0.5 text-xs text-muted">{label}</dt>
                <dd className="num font-display text-xl font-semibold sm:text-2xl">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="lg:col-span-6 lg:pl-6">{work.isLoading ? <Skeleton className="aspect-[4/3] rounded-lg" /> : shots.length >= 3 ? <HeroCollage shots={shots} /> : <HeroSpecimen />}</div>
      </div>
    </section>
  );
}

/** Three real jobs from the gallery, stacked editorially, with the print-spec diagram pinned on top. */
function HeroCollage({ shots }) {
  const shot = (s, className, eager) => (
    <figure className={cn('relative overflow-hidden rounded-lg bg-sunken', className)}>
      <img src={s.src} alt={s.alt} width={s.width} height={s.height} loading={eager ? 'eager' : 'lazy'} className="h-full w-full object-cover" />
      <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/85 to-transparent px-3 pt-10 pb-2.5 text-xs text-on-ink">
        <span className="font-medium">{s.alt}</span>
        {s.item.specs && <span className="block truncate font-mono text-2xs text-on-ink-muted">{s.item.specs}</span>}
      </figcaption>
    </figure>
  );
  return (
    <div className="relative animate-fade-in pb-2 sm:pb-8">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-6 sm:grid-rows-2">
        {shot(shots[0], 'col-span-2 aspect-[16/10] shadow-pop sm:col-span-4 sm:row-span-2 sm:aspect-auto', true)}
        {shot(shots[1], 'aspect-square sm:col-span-2')}
        {shot(shots[2], 'aspect-square sm:col-span-2')}
      </div>
      <div className="surface-ink absolute -bottom-2 -left-3 hidden w-48 rounded-lg p-3 shadow-pop sm:block lg:-left-8">
        <HeroSpecimen compact />
      </div>
    </div>
  );
}

/** A tiny print-spec diagram — trim, bleed and safe area — the core idea of the product. */
function HeroSpecimen({ compact = false }) {
  return (
    <div className={compact ? '' : 'relative mx-auto w-full max-w-md'} aria-hidden>
      <svg viewBox="0 0 220 160" className="w-full">
        <rect x="10" y="10" width="200" height="140" rx="10" fill="var(--color-accent)" opacity="0.2" />
        <rect x="16" y="16" width="188" height="128" rx="7" fill={compact ? 'var(--color-ink-3)' : 'var(--color-ink)'} />
        <rect x="28" y="28" width="164" height="104" rx="3" fill="none" stroke="var(--color-paper)" strokeOpacity="0.35" strokeDasharray="3 3" />
        <text x="110" y="92" textAnchor="middle" fontFamily="Space Grotesk, sans-serif" fontWeight="700" fontSize="52" fill="var(--color-paper)">
          1042
        </text>
        <text x="110" y="116" textAnchor="middle" fontFamily="Inter, sans-serif" fontSize="9" letterSpacing="2" fill="var(--color-accent)">
          NORTHSIDE 10K
        </text>
        <circle cx="30" cy="30" r="3" fill="var(--color-paper)" opacity="0.5" />
        <circle cx="190" cy="30" r="3" fill="var(--color-paper)" opacity="0.5" />
      </svg>
      <div className={cn('mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 font-mono text-2xs', compact ? 'text-on-ink-muted' : 'text-muted')}>
        <span>
          <i className="mr-1.5 inline-block h-2 w-2 bg-accent/40" />
          bleed
        </span>
        <span>
          <i className={cn('mr-1.5 inline-block h-2 w-2', compact ? 'bg-paper' : 'bg-ink')} />
          trim
        </span>
        <span>
          <i className={cn('mr-1.5 inline-block h-2 w-2 border border-dashed', compact ? 'border-paper' : 'border-ink')} />
          safe area
        </span>
      </div>
    </div>
  );
}

function DivisionHub() {
  const divisions = useQuery({ queryKey: keys.divisions, queryFn: catalogApi.divisions });
  const work = useWorkImages();
  return (
    <section className="container-page py-16 sm:py-24" aria-labelledby="hub-heading">
      <div className="grid gap-4 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-7">
          <p className="eyebrow-rule">Six divisions</p>
          <h2 id="hub-heading" className="mt-3 text-display-2 font-semibold">
            One workshop, every format
          </h2>
        </div>
        <div className="lg:col-span-5">
          <p className="max-w-sm text-sm text-muted lg:ml-auto lg:text-right">Paper, vinyl, Tyvek, polypropylene, rubber, acrylic, brass and birch ply — printed, engraved or cut in-house.</p>
        </div>
      </div>
      {divisions.error ? (
        <ErrorState className="mt-10" error={divisions.error} onRetry={divisions.refetch} />
      ) : (
        <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {divisions.isLoading
            ? Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className={cn('min-h-72 rounded-lg', i === 0 && 'sm:col-span-2 lg:row-span-2')} />)
            : divisions.data.map((d, i) => <DivisionTile key={d._id} division={d} index={i} shot={work.byDivision.get(d.key)} />)}
        </div>
      )}
      <Link to="/shop" className="mt-6 flex items-center gap-1 text-sm font-medium text-ink-2 hover:text-ink">
        Browse all products <ArrowRight className="h-4 w-4" />
      </Link>
    </section>
  );
}

function DivisionTile({ division: d, index, shot }) {
  const lead = index === 0;
  return (
    <Link
      to={`/shop/${d.key}`}
      className={cn(
        'group flex flex-col overflow-hidden rounded-lg border border-line bg-surface transition-[border-color,box-shadow] duration-300 ease-out-quart hover:border-line-strong hover:shadow-pop',
        lead && 'sm:col-span-2 lg:row-span-2',
      )}
    >
      <div className={cn('relative overflow-hidden bg-sunken', lead ? 'aspect-[4/3] lg:aspect-auto lg:flex-1' : 'aspect-[16/10]')}>
        {shot ? (
          <img
            src={shot.src}
            alt=""
            loading="lazy"
            width={shot.width}
            height={shot.height}
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out-quart group-hover:scale-[1.04]"
          />
        ) : (
          <div className="grid h-full place-items-center text-faint">
            <DivisionGlyph divisionKey={d.key} className="h-10 w-10" />
          </div>
        )}
        <span className="num absolute top-3 left-3 rounded-sm bg-ink px-1.5 py-0.5 font-mono text-2xs text-on-ink">0{index + 1}</span>
      </div>
      <div className={cn('flex items-start gap-4', lead ? 'p-5 sm:p-6' : 'p-4 sm:p-5')}>
        <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-md border border-line bg-paper text-ink transition-colors group-hover:border-accent group-hover:bg-accent group-hover:text-white">
          <DivisionGlyph divisionKey={d.key} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className={cn('font-display font-semibold tracking-tight', lead ? 'text-2xl' : 'text-lg')}>{d.name}</h3>
          <p className="mt-0.5 text-sm text-muted">{d.tagline}</p>
        </div>
        <span className="num flex shrink-0 items-center gap-1 pt-1 text-xs font-medium text-ink-2 group-hover:text-accent-ink">
          {d.productCount}
          <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-label="products" />
        </span>
      </div>
    </Link>
  );
}

function HowItWorks() {
  const steps = [
    { icon: Ruler, title: 'Configure', body: 'Any size inside the product limits, any material, any quantity — priced live.' },
    { icon: Layers, title: 'Design or upload', body: 'Our designer keeps you inside the print area. Or upload PDF, SVG, AI or PNG.' },
    { icon: FileCheck2, title: 'Approve your proof', body: 'Versioned proofs (v1, v2…) with a full approval log. Nothing prints without your sign-off.', gate: true },
    { icon: Printer, title: 'Into production', body: 'Print-ready files with bleed are generated automatically and your job joins the line.' },
  ];
  return (
    <section className="surface-ink" aria-labelledby="how-heading">
      <div className="container-page grid gap-12 py-16 sm:py-24 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <p className="eyebrow-rule">How it works</p>
          <h2 id="how-heading" className="mt-3 text-display-2 font-semibold">
            From quote to finished piece
          </h2>
          <p className="mt-4 max-w-sm text-sm text-on-ink-muted">The approval gate is the heart of the workshop: print files are only generated from a proof you have signed off.</p>
          <Button as={Link} to="/shop" variant="primary" className="mt-8" iconRight={ArrowRight}>
            Start an order
          </Button>
        </div>
        <ol className="grid gap-px overflow-hidden rounded-lg border border-ink-line bg-ink-line sm:grid-cols-2 lg:col-span-8">
          {steps.map(({ icon: Icon, title, body, gate }, i) => (
            <li key={title} className={cn('relative p-6 sm:p-7', gate ? 'bg-ink-3' : 'bg-ink')}>
              <div className="flex items-center justify-between">
                <span className={cn('grid h-10 w-10 place-items-center rounded-md', gate ? 'bg-accent text-white' : 'bg-ink-3 text-on-ink')}>
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <span className="num font-mono text-2xs text-on-ink-muted">STEP 0{i + 1}</span>
              </div>
              <h3 className="mt-6 font-display text-lg font-semibold">{title}</h3>
              <p className="mt-1.5 text-sm text-on-ink-muted">{body}</p>
              {gate && <p className="mt-4 font-mono text-2xs tracking-wider text-accent uppercase">Approval gate</p>}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Calculator() {
  const products = useQuery({ queryKey: keys.products({}), queryFn: () => catalogApi.products({}) });
  const [slug, setSlug] = useState(null);
  // One configuration per product, so switching back and forth keeps each one's choices.
  const [configs, setConfigs] = useState({});
  const product = products.data?.find((p) => p.slug === slug) ?? products.data?.[0];
  const config = product ? (configs[product.slug] ?? initialConfiguration(product)) : null;
  const setConfig = (next) => setConfigs((all) => ({ ...all, [product.slug]: next }));

  const errors = useMemo(() => (product && config ? validateConfiguration(product, config) : []), [product, config]);
  const price = product && config && !errors.length ? calculatePrice(product, config) : null;

  return (
    <section id="calculator" className="scroll-mt-20 border-b border-line bg-surface" aria-labelledby="calc-heading">
      <div className="container-page grid gap-10 py-16 sm:py-24 lg:grid-cols-[1fr_24rem]">
        <div className="min-w-0">
          <p className="eyebrow-rule">Instant pricing</p>
          <h2 id="calc-heading" className="mt-3 text-display-2 font-semibold">
            Price it before you design it
          </h2>
          <p className="mt-3 max-w-lg text-sm text-muted">Every size, material and quantity is priced live. Volume discounts apply automatically and totals include VAT.</p>

          {products.error ? (
            <ErrorState className="mt-8" error={products.error} onRetry={products.refetch} />
          ) : !product || !config ? (
            <Skeleton className="mt-8 h-96 rounded-lg" />
          ) : (
            <div className="mt-8 space-y-6">
              <Field label="Product">
                {(p) => (
                  <Select {...p} value={product.slug} onChange={(e) => setSlug(e.target.value)} className="max-w-sm">
                    {products.data.map((x) => (
                      <option key={x.slug} value={x.slug}>
                        {x.division?.name} — {x.name}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <ConfiguratorControls product={product} config={config} onChange={setConfig} errors={errors} compact />
            </div>
          )}
        </div>

        <div className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-lg border border-line bg-paper p-5 shadow-card">
            {price ? <PriceSummary price={price} /> : errors.length ? <Alert tone="warning" title="Check your options">{errors[0]}</Alert> : <Skeleton className="h-40" />}
            {product && config && (
              <div className="mt-5 grid gap-2">
                <Button as={Link} to={`/design/${product.slug}?${configToParams(config)}`} variant="primary" className="justify-center" disabled={!price}>
                  Design this now
                </Button>
                <Button as={Link} to={`/products/${product.slug}?${configToParams(config)}`} variant="secondary" className="justify-center">
                  See product details
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function GalleryTeaser() {
  const gallery = useQuery({ queryKey: keys.gallery(), queryFn: () => catalogApi.gallery() });
  if (gallery.isLoading || gallery.error || !gallery.data?.length) return null;
  return (
    <section aria-labelledby="work-heading">
      <div className="container-page py-16 sm:py-24">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow-rule">Recent work</p>
            <h2 id="work-heading" className="mt-3 text-display-2 font-semibold">
              Off the press this month
            </h2>
          </div>
          <Button as={Link} to="/gallery" variant="secondary" size="sm" iconRight={ArrowRight}>
            Full gallery
          </Button>
        </div>
        {/* the hero already shows the first three */}
        <GalleryGrid items={gallery.data.length > 6 ? gallery.data.slice(3, 9) : gallery.data.slice(0, 6)} />
      </div>
    </section>
  );
}
