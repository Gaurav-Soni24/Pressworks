import { calculatePrice, validateConfiguration } from '@pressworks/shared';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, ArrowUpRight, FileCheck2, Layers, Printer, Ruler } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { DivisionGlyph } from '@/components/shared/Brand';
import { PriceSummary } from '@/components/shared/PriceSummary';
import { Alert, Button, ErrorState, Field, Select, Skeleton } from '@/components/ui';
import { keys } from '@/lib/queryClient';
import { catalogApi } from '@/services';
import { ConfiguratorControls } from '../components/ConfiguratorControls';
import { GalleryGrid } from '../components/GalleryGrid';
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
      <Calculator />
      <HowItWorks />
      <GalleryTeaser />
    </>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-line">
      <div className="absolute inset-0 opacity-60" style={{ backgroundImage: 'linear-gradient(var(--color-line) 1px, transparent 1px), linear-gradient(90deg, var(--color-line) 1px, transparent 1px)', backgroundSize: '32px 32px', maskImage: 'linear-gradient(to bottom, black, transparent 85%)' }} aria-hidden />
      <div className="container-page relative grid items-center gap-12 py-16 sm:py-24 lg:grid-cols-[1.1fr_1fr]">
        <div className="animate-rise">
          <p className="eyebrow">Print · Engrave · Cut</p>
          <h1 className="mt-4 font-display text-4xl leading-[1.05] font-semibold tracking-tight sm:text-6xl">
            Made to measure,
            <br />
            <span className="text-accent">proofed before press.</span>
          </h1>
          <p className="mt-5 max-w-lg text-base text-ink-2 sm:text-lg">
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
        </div>
        <HeroSpecimen />
      </div>
    </section>
  );
}

/** A tiny print-spec diagram — trim, bleed and safe area — the core idea of the product. */
function HeroSpecimen() {
  return (
    <div className="relative mx-auto w-full max-w-md" aria-hidden>
      <svg viewBox="0 0 220 160" className="w-full">
        <rect x="10" y="10" width="200" height="140" rx="10" fill="#e4572e" opacity="0.14" />
        <rect x="16" y="16" width="188" height="128" rx="7" fill="#16181a" />
        <rect x="28" y="28" width="164" height="104" rx="3" fill="none" stroke="#f4f1ea" strokeOpacity="0.35" strokeDasharray="3 3" />
        <text x="110" y="92" textAnchor="middle" fontFamily="Space Grotesk, sans-serif" fontWeight="700" fontSize="52" fill="#f4f1ea">
          1042
        </text>
        <text x="110" y="116" textAnchor="middle" fontFamily="Inter, sans-serif" fontSize="9" letterSpacing="2" fill="#e4572e">
          NORTHSIDE 10K
        </text>
        <circle cx="30" cy="30" r="3" fill="#f4f1ea" opacity="0.5" />
        <circle cx="190" cy="30" r="3" fill="#f4f1ea" opacity="0.5" />
      </svg>
      <div className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-1 font-mono text-2xs text-muted">
        <span><i className="mr-1.5 inline-block h-2 w-2 bg-accent/30" />bleed</span>
        <span><i className="mr-1.5 inline-block h-2 w-2 bg-ink" />trim</span>
        <span><i className="mr-1.5 inline-block h-2 w-2 border border-dashed border-ink" />safe area</span>
      </div>
    </div>
  );
}

function DivisionHub() {
  const divisions = useQuery({ queryKey: keys.divisions, queryFn: catalogApi.divisions });
  return (
    <section className="container-page py-16 sm:py-20" aria-labelledby="hub-heading">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Six divisions</p>
          <h2 id="hub-heading" className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">One workshop, every format</h2>
        </div>
        <Link to="/shop" className="hidden items-center gap-1 text-sm font-medium text-ink-2 hover:text-ink sm:flex">
          All products <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
      {divisions.error ? (
        <ErrorState className="mt-8" error={divisions.error} onRetry={divisions.refetch} />
      ) : (
        <div className="mt-8 grid gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
          {divisions.isLoading
            ? Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-44 rounded-none" />)
            : divisions.data.map((d, i) => (
                <Link key={d._id} to={`/shop/${d.key}`} className="group relative flex min-h-44 flex-col bg-surface p-6 transition-colors hover:bg-white">
                  <div className="flex items-start justify-between">
                    <span className="grid h-11 w-11 place-items-center rounded-md border border-line bg-paper text-ink transition-colors group-hover:border-accent group-hover:text-accent">
                      <DivisionGlyph divisionKey={d.key} />
                    </span>
                    <span className="num font-mono text-2xs text-faint">0{i + 1}</span>
                  </div>
                  <h3 className="mt-5 font-display text-lg font-semibold tracking-tight">{d.name}</h3>
                  <p className="mt-1 text-sm text-muted">{d.tagline}</p>
                  <span className="mt-auto flex items-center gap-1 pt-4 text-xs font-medium text-ink-2 group-hover:text-accent-ink">
                    {d.productCount} {d.productCount === 1 ? 'product' : 'products'} <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
                </Link>
              ))}
        </div>
      )}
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
    <section id="calculator" className="scroll-mt-20 border-y border-line bg-surface" aria-labelledby="calc-heading">
      <div className="container-page grid gap-10 py-16 sm:py-20 lg:grid-cols-[1fr_24rem]">
        <div>
          <p className="eyebrow">Instant pricing</p>
          <h2 id="calc-heading" className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Price it before you design it</h2>
          <p className="mt-2 max-w-lg text-sm text-muted">Every size, material and quantity is priced live. Volume discounts apply automatically and totals include VAT.</p>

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
          <div className="rounded-xl border border-line bg-paper p-5 shadow-sm">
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

function HowItWorks() {
  const steps = [
    { icon: Ruler, title: 'Configure', body: 'Any size inside the product limits, any material, any quantity — priced live.' },
    { icon: Layers, title: 'Design or upload', body: 'Our designer keeps you inside the print area. Or upload PDF, SVG, AI or PNG.' },
    { icon: FileCheck2, title: 'Approve your proof', body: 'Versioned proofs (v1, v2…) with a full approval log. Nothing prints without your sign-off.' },
    { icon: Printer, title: 'Into production', body: 'Print-ready files with bleed are generated automatically and your job joins the line.' },
  ];
  return (
    <section className="container-page py-16 sm:py-20" aria-labelledby="how-heading">
      <p className="eyebrow">How it works</p>
      <h2 id="how-heading" className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">From quote to finished piece</h2>
      <ol className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map(({ icon: Icon, title, body }, i) => (
          <li key={title} className="relative">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-md bg-ink text-paper">
                <Icon className="h-5 w-5" aria-hidden />
              </span>
              <span className="num font-mono text-xs text-faint">STEP 0{i + 1}</span>
            </div>
            <h3 className="mt-4 font-display font-semibold">{title}</h3>
            <p className="mt-1 text-sm text-muted">{body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function GalleryTeaser() {
  const gallery = useQuery({ queryKey: keys.gallery(), queryFn: () => catalogApi.gallery() });
  if (gallery.isLoading || gallery.error || !gallery.data?.length) return null;
  return (
    <section className="border-t border-line bg-surface" aria-labelledby="work-heading">
      <div className="container-page py-16 sm:py-20">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Recent work</p>
            <h2 id="work-heading" className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Off the press this month</h2>
          </div>
          <Button as={Link} to="/gallery" variant="secondary" size="sm" iconRight={ArrowRight}>
            Full gallery
          </Button>
        </div>
        <GalleryGrid items={gallery.data.slice(0, 6)} />
      </div>
    </section>
  );
}
