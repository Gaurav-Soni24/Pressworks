import { calculatePrice, validateConfiguration } from '@pressworks/shared';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { DivisionGlyph } from '@/components/shared/Brand';
import { CropMarks, Marquee, RegMark, Reveal, SectionHead } from '@/components/shared/Editorial';
import { PriceSummary } from '@/components/shared/PriceSummary';
import { Alert, Button, ErrorState, Skeleton } from '@/components/ui';
import { cn } from '@/lib/cn';
import { keys } from '@/lib/queryClient';
import { catalogApi } from '@/services';
import { ConfiguratorControls } from '../components/ConfiguratorControls';
import { Receipt } from '../components/Receipt';
import { useWorkImages } from '../hooks/useWorkImages';
import { configToParams, initialConfiguration } from '../lib';

const MATERIALS = ['Gloss vinyl', 'Tyvek', 'Kraft paper', 'Polypropylene 1 mm', 'Natural rubber', 'Brushed brass', 'Cast acrylic', 'Birch ply', 'Holographic film', 'Synthetic paper'];

export default function HomePage() {
  return (
    <>
      <Hero />
      <Marquee items={MATERIALS} className="surface-ink border-y border-ink py-3.5 font-mono text-xs tracking-[0.12em] uppercase" />
      <DivisionIndex />
      <Process />
      <Calculator />
      <Showcase />
    </>
  );
}

/* ───────────────────────────── Hero ───────────────────────────── */

function Hero() {
  const work = useWorkImages();
  const [lead, second, third] = work.shots;
  return (
    <section className="relative overflow-hidden" aria-labelledby="hero-heading">
      {/* the Swiss grid, made visible */}
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <div className="container-page h-full">
          <div className="bg-columns h-full opacity-60 [mask-image:linear-gradient(to_bottom,black_40%,transparent)]" />
        </div>
      </div>

      <div className="container-page relative pt-6 pb-16 sm:pt-8 lg:pb-24">
        <div className="flex items-center justify-between gap-4 border-b border-ink pb-3 font-mono text-2xs tracking-[0.14em] text-muted uppercase">
          <span>
            <span className="text-ink">Nº 06</span> — Foundry Yard, Leeds
          </span>
          <span className="hidden sm:inline">Print · Engrave · Cut</span>
          <span className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden />
            Press open
          </span>
        </div>

        <div className="relative mt-10 lg:mt-14">
          <h1 id="hero-heading" className="relative z-10 animate-rise text-display-0 font-semibold">
            Made to
            <br />
            measure<span className="text-accent">.</span>
          </h1>

          {lead ? (
            <div className="mt-10 lg:absolute lg:top-0 lg:right-0 lg:mt-0 lg:w-[40%]">
              <HeroStack lead={lead} second={second} third={third} />
            </div>
          ) : (
            work.isLoading && <Skeleton className="mt-10 aspect-[4/3] lg:absolute lg:top-0 lg:right-0 lg:mt-0 lg:w-[40%]" />
          )}
        </div>

        <div className="mt-10 grid gap-10 lg:mt-16 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-5">
            <p className="font-display text-2xl leading-tight font-semibold tracking-tight text-accent sm:text-3xl">Proofed before press.</p>
            <p className="mt-4 max-w-md text-base leading-relaxed text-ink-2 sm:text-[17px]">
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
          <dl className="grid grid-cols-3 gap-x-4 self-end border-t border-line-strong pt-4 lg:col-span-4 lg:col-start-6">
            {[
              ['06', 'print divisions'],
              ['1 mm', 'sizing steps'],
              ['v1→vN', 'versioned proofs'],
            ].map(([value, label]) => (
              <div key={label} className="flex flex-col-reverse">
                <dt className="mt-1 text-xs text-muted">{label}</dt>
                <dd className="num font-display text-2xl font-semibold tracking-tight">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}

/** Real proofs on the bench: one large with crop marks, two offset prints. */
function HeroStack({ lead, second, third }) {
  return (
    <div className="relative pb-14 pl-6 sm:pl-10">
      <CropMarks className="animate-fade-in">
        <figure className="overflow-hidden bg-sunken shadow-pop">
          <img src={lead.src} alt={lead.alt} width={lead.width} height={lead.height} fetchPriority="high" className="aspect-[4/3] w-full object-cover" />
        </figure>
      </CropMarks>
      {second && (
        <figure className="absolute bottom-0 left-0 w-[42%] -rotate-3 overflow-hidden border-4 border-surface bg-sunken shadow-pop transition-transform duration-500 ease-out-quart hover:rotate-0">
          <img src={second.src} alt={second.alt} width={second.width} height={second.height} className="aspect-square w-full object-cover" />
        </figure>
      )}
      {third && (
        <figure className="absolute right-4 -bottom-2 hidden w-[30%] rotate-2 overflow-hidden border-4 border-surface bg-sunken shadow-pop transition-transform duration-500 ease-out-quart hover:rotate-0 sm:block">
          <img src={third.src} alt={third.alt} width={third.width} height={third.height} className="aspect-square w-full object-cover" />
        </figure>
      )}
      <p className="absolute top-3 right-3 max-w-[70%] truncate bg-ink px-2 py-1 font-mono text-2xs text-on-ink">Fig. 01 — {lead.alt}</p>
    </div>
  );
}

/* ─────────────────────── Division index (discovery) ─────────────────────── */

function DivisionIndex() {
  const divisions = useQuery({ queryKey: keys.divisions, queryFn: catalogApi.divisions });
  const work = useWorkImages();
  const [active, setActive] = useState(0);
  const list = divisions.data ?? [];
  const activeShot = list[active] ? work.byDivision.get(list[active].key) : null;

  return (
    <section className="container-page py-20 sm:py-28" aria-labelledby="index-heading">
      <SectionHead
        index={1}
        kicker="Divisions"
        id="index-heading"
        title="One workshop, every format."
        intro="Paper, vinyl, Tyvek, polypropylene, rubber, acrylic, brass and birch ply — printed, engraved or cut in-house."
      />

      {divisions.error ? (
        <ErrorState className="mt-12" error={divisions.error} onRetry={divisions.refetch} />
      ) : (
        <div className="mt-12 grid gap-10 lg:grid-cols-12 lg:gap-8">
          {/* Desktop: the hovered division's real work, cross-faded in a sticky plate. */}
          <div className="hidden lg:col-span-3 lg:block">
            <div className="sticky top-28">
              <CropMarks>
                <div className="relative aspect-[3/4] overflow-hidden bg-sunken">
                  {list.map((d, i) => {
                    const shot = work.byDivision.get(d.key);
                    return shot ? (
                      <img
                        key={d._id}
                        src={shot.src}
                        alt=""
                        loading="lazy"
                        className={cn(
                          'absolute inset-0 h-full w-full object-cover transition-[opacity,transform] duration-700 ease-out-quart',
                          i === active ? 'scale-100 opacity-100' : 'scale-105 opacity-0',
                        )}
                      />
                    ) : null;
                  })}
                  {list[active] && (
                    <span className="absolute top-3 left-3 grid h-9 w-9 place-items-center bg-paper text-ink">
                      <DivisionGlyph divisionKey={list[active].key} className="h-5 w-5" />
                    </span>
                  )}
                </div>
              </CropMarks>
              {list[active] && (
                <p className="mt-5 font-mono text-2xs leading-relaxed tracking-wide text-muted uppercase">
                  Fig. 0{active + 1} — {activeShot?.alt ?? list[active].name}
                  {activeShot?.item.specs && (
                    <>
                      <br />
                      <span className="text-faint">{activeShot.item.specs}</span>
                    </>
                  )}
                </p>
              )}
            </div>
          </div>

          <ol className="lg:col-span-9">
            {divisions.isLoading
              ? Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="my-3 h-20" />)
              : list.map((d, i) => {
                  const shot = work.byDivision.get(d.key);
                  const on = i === active;
                  return (
                    <li key={d._id} className="border-b border-line first:border-t">
                      <Link
                        to={`/shop/${d.key}`}
                        onMouseEnter={() => setActive(i)}
                        onFocus={() => setActive(i)}
                        className="group grid grid-cols-[auto_1fr_auto] items-center gap-4 py-5 sm:gap-6 sm:py-6"
                      >
                        <span className={cn('num w-7 font-mono text-xs transition-colors', on ? 'lg:text-accent' : 'text-faint')}>0{i + 1}</span>
                        <span className="flex min-w-0 items-center gap-4">
                          {shot && <img src={shot.src} alt="" loading="lazy" className="h-14 w-14 shrink-0 object-cover lg:hidden" />}
                          <span className="min-w-0">
                            <span
                              className={cn(
                                'block font-display text-2xl leading-tight font-semibold tracking-tight transition-[color,transform] duration-300 ease-out-quart sm:text-4xl lg:text-5xl',
                                on ? 'lg:translate-x-2' : 'lg:text-ink-2',
                              )}
                            >
                              {d.name}
                            </span>
                            <span className="mt-1 block text-sm text-muted">{d.tagline}</span>
                          </span>
                        </span>
                        <span className="flex items-center gap-3 text-sm text-ink-2">
                          <span className="num hidden font-mono text-xs sm:inline">
                            {d.productCount} {d.productCount === 1 ? 'product' : 'products'}
                          </span>
                          <span
                            className={cn(
                              'grid h-10 w-10 place-items-center rounded-full border transition-colors duration-300',
                              on ? 'lg:border-accent lg:bg-accent lg:text-white' : 'border-line-strong',
                              'border-line-strong group-hover:border-ink',
                            )}
                          >
                            <ArrowUpRight className="h-4 w-4" aria-hidden />
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
          </ol>
        </div>
      )}
    </section>
  );
}

/* ─────────────────────────── Process story ─────────────────────────── */

const STEPS = [
  { title: 'Configure', body: 'Any size inside the product limits, any material, any quantity — priced live as you change it.' },
  { title: 'Design or upload', body: 'The designer keeps you inside the real print area. Or upload PDF, SVG, AI or PNG.' },
  { title: 'Approve the proof', body: 'Versioned proofs — v1, v2, v3 — with a full approval log. Nothing prints without your sign-off.', gate: true },
  { title: 'Into production', body: 'Print-ready files with bleed are generated on approval, named and filed, and your job joins the line.' },
];

const SPECS = [
  ['300', 'dpi', 'minimum output resolution'],
  ['3', 'mm', 'bleed added to every print edge'],
  ['24', 'h', 'typical proof turnaround'],
  ['0', 'guesswork', 'you approve exactly what we print'],
];

function Process() {
  return (
    <section className="surface-ink relative overflow-hidden" aria-labelledby="process-heading">
      <div className="container-page py-20 sm:py-28">
        <SectionHead
          tone="ink"
          index={2}
          kicker="Process"
          id="process-heading"
          title="From quote to finished piece."
          intro="The approval gate is the heart of the workshop: print files are only ever generated from a proof you have signed off."
        />

        <ol className="mt-16 grid gap-px border border-ink-line bg-ink-line sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, i) => (
            <Reveal as="li" key={step.title} delay={i * 90} className={cn('relative flex flex-col p-6 sm:p-8', step.gate ? 'bg-accent text-white' : 'bg-ink')}>
              <span className={cn('num font-display text-7xl leading-none font-semibold tracking-tighter sm:text-8xl', step.gate ? 'text-white' : 'text-ink-line')}>{i + 1}</span>
              <h3 className="mt-10 font-display text-xl font-semibold">{step.title}</h3>
              <p className={cn('mt-2 text-sm leading-relaxed', step.gate ? 'text-white/85' : 'text-on-ink-muted')}>{step.body}</p>
              {step.gate && (
                <p className="mt-6 flex items-center gap-2 font-mono text-2xs tracking-[0.14em] uppercase">
                  <RegMark className="h-3.5 w-3.5" /> The approval gate
                </p>
              )}
            </Reveal>
          ))}
        </ol>

        <dl className="mt-16 grid grid-cols-2 gap-y-10 border-t border-ink-line pt-10 lg:grid-cols-4">
          {SPECS.map(([value, unit, label], i) => (
            <Reveal key={label} delay={i * 80} className="pr-6">
              <dt className="sr-only">{label}</dt>
              <dd className="num font-display text-5xl font-semibold tracking-tighter sm:text-6xl">
                {value}
                <span className="ml-1 text-xl tracking-normal text-accent sm:text-2xl">{unit}</span>
              </dd>
              <dd className="mt-2 max-w-[14rem] text-sm text-on-ink-muted">{label}</dd>
            </Reveal>
          ))}
        </dl>
      </div>
    </section>
  );
}

/* ─────────────────────────── Instant pricing ─────────────────────────── */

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
    <section id="calculator" className="scroll-mt-16 bg-surface" aria-labelledby="calc-heading">
      <div className="container-page py-20 sm:py-28">
        <SectionHead
          index={3}
          kicker="Instant pricing"
          id="calc-heading"
          title="Price it before you design it."
          intro="Every size, material and quantity is priced live by the same engine the checkout uses. Volume discounts apply automatically; totals include VAT."
        />

        {products.error ? (
          <ErrorState className="mt-12" error={products.error} onRetry={products.refetch} />
        ) : !product || !config ? (
          <Skeleton className="mt-12 h-[32rem]" />
        ) : (
          <div className="mt-12 grid gap-10 lg:grid-cols-12 lg:gap-8">
            <div className="min-w-0 lg:col-span-7">
              <fieldset className="min-w-0">
                <legend className="eyebrow mb-3">01 — Choose a product</legend>
                <div className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0">
                  {products.data.map((x) => {
                    const on = x.slug === product.slug;
                    return (
                      <button
                        key={x.slug}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setSlug(x.slug)}
                        className={cn(
                          'flex w-36 shrink-0 snap-start flex-col items-start gap-3 rounded-md border p-3 text-left transition-[border-color,background-color,color] duration-200 sm:w-auto',
                          on ? 'border-ink bg-ink text-on-ink' : 'border-line-strong bg-paper hover:border-ink',
                        )}
                      >
                        <DivisionGlyph divisionKey={x.division?.key} className={cn('h-5 w-5', on ? 'text-accent' : 'text-muted')} />
                        <span className="text-[13px] leading-tight font-medium">{x.name}</span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>
              <div className="mt-8 border-t border-line pt-8">
                <p className="eyebrow mb-5">02 — Size, material, quantity</p>
                <ConfiguratorControls product={product} config={config} onChange={setConfig} errors={errors} compact />
              </div>
            </div>

            <div className="lg:col-span-4 lg:col-start-9">
              <div className="lg:sticky lg:top-24">
                <Receipt title={product.name} subtitle={product.division?.name}>
                  {price ? <PriceSummary price={price} /> : errors.length ? <Alert tone="warning" title="Check your options">{errors[0]}</Alert> : <Skeleton className="h-40" />}
                  <div className="mt-6 grid gap-2">
                    <Button as={price ? Link : 'button'} to={price ? `/design/${product.slug}?${configToParams(config)}` : undefined} variant="primary" size="lg" className="justify-center" disabled={!price}>
                      Design this now
                    </Button>
                    <Button as={Link} to={`/products/${product.slug}?${configToParams(config)}`} variant="ghost" className="justify-center" iconRight={ArrowRight}>
                      Product details
                    </Button>
                  </div>
                </Receipt>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

/* ───────────────────────────── Showcase ───────────────────────────── */

// An editorial spread: one lead plate, two stacked, then a row of three.
const SPREAD = [
  { cell: 'lg:col-span-7 lg:row-span-2', frame: 'aspect-[4/3] lg:aspect-auto lg:min-h-[30rem]' },
  { cell: 'lg:col-span-5', frame: 'aspect-[16/10]' },
  { cell: 'lg:col-span-5', frame: 'aspect-[16/10]' },
  { cell: 'lg:col-span-4', frame: 'aspect-[4/3]' },
  { cell: 'lg:col-span-4', frame: 'aspect-[4/3]' },
  { cell: 'lg:col-span-4', frame: 'aspect-[4/3]' },
];

function Showcase() {
  const work = useWorkImages();
  const shots = work.shots.length > 9 ? work.shots.slice(3, 9) : work.shots.slice(0, 6);
  if (!shots.length) return null;
  return (
    <section className="container-page py-20 sm:py-28" aria-labelledby="work-heading">
      <SectionHead
        index={4}
        kicker="Recent work"
        id="work-heading"
        title="Off the press this month."
        action={
          <Button as={Link} to="/gallery" variant="secondary" iconRight={ArrowRight}>
            Full archive
          </Button>
        }
      />
      <div className="mt-12 grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-12">
        {shots.map((s, i) => (
          <Reveal key={s.item._id} delay={(i % 3) * 80} className={cn('group flex flex-col', SPREAD[i].cell)}>
            <Link to={s.item.product ? `/products/${s.item.product.slug}` : '/gallery'} className="flex flex-1 flex-col">
              <div className={cn('relative flex-1 overflow-hidden bg-sunken', SPREAD[i].frame)}>
                <img
                  src={s.src}
                  alt={s.alt}
                  width={s.width}
                  height={s.height}
                  loading="lazy"
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out-quart group-hover:scale-[1.03]"
                />
                <span className="absolute top-3 left-3 bg-paper px-1.5 py-0.5 font-mono text-2xs text-ink">0{i + 1}</span>
              </div>
              <div className="flex items-baseline justify-between gap-4 border-b border-line py-3">
                <div className="min-w-0">
                  <h3 className="truncate font-display text-[15px] font-semibold group-hover:text-accent-ink">{s.alt}</h3>
                  {s.item.client && <p className="truncate text-xs text-muted">for {s.item.client}</p>}
                </div>
                <span className="hidden shrink-0 font-mono text-2xs text-muted sm:inline">{s.item.specs}</span>
              </div>
            </Link>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
