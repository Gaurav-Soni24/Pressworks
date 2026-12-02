import { calculatePrice, instantiateTemplate, validateConfiguration } from '@pressworks/shared';
import { useQuery } from '@tanstack/react-query';
import { Check, ChevronRight, FileUp, PenTool, ShieldCheck } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArtworkPreview } from '@/components/shared/Artwork';
import { CropMarks, Reveal, SectionHead } from '@/components/shared/Editorial';
import { FileDropzone } from '@/components/shared/FileDropzone';
import { PriceSummary } from '@/components/shared/PriceSummary';
import { Alert, Button, ErrorState, Modal, Skeleton, useToast } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { useDebounce } from '@/hooks/useDebounce';
import { cn } from '@/lib/cn';
import { money, number } from '@/lib/format';
import { keys } from '@/lib/queryClient';
import { assetApi, catalogApi, orderApi } from '@/services';
import { ConfiguratorControls } from '../components/ConfiguratorControls';
import { Receipt } from '../components/Receipt';
import { useWorkImages } from '../hooks/useWorkImages';
import { configToParams, initialConfiguration } from '../lib';

export default function ProductPage() {
  const { slug } = useParams();
  const query = useQuery({ queryKey: keys.product(slug), queryFn: () => catalogApi.product(slug) });

  if (query.isLoading) return <ProductSkeleton />;
  if (query.error) {
    return (
      <div className="container-page py-16">
        <ErrorState error={query.error} onRetry={query.refetch} title={query.error.status === 404 ? 'Product not found' : undefined} />
      </div>
    );
  }
  return <ProductConfigurator key={slug} product={query.data.product} templates={query.data.templates} />;
}

function ProductConfigurator({ product, templates }) {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [config, setConfig] = useState(() => initialConfiguration(product, params));
  const [templateId, setTemplateId] = useState(() => params.get('t') ?? templates.find((t) => t.isDefault)?._id ?? templates[0]?._id);
  const [uploadOpen, setUploadOpen] = useState(false);

  const errors = validateConfiguration(product, config);
  const valid = errors.length === 0;
  const price = useMemo(() => (valid ? calculatePrice(product, config) : null), [product, config, valid]);
  const template = templates.find((t) => t._id === templateId);

  // Keep the URL shareable without spamming history on every keystroke.
  const debounced = useDebounce(config, 300);
  useEffect(() => {
    setParams(configToParams(debounced, templateId ? { t: templateId } : {}), { replace: true });
  }, [debounced, templateId, setParams]);

  const preview = useMemo(() => {
    if (!valid) return null;
    const size = { widthMm: config.widthMm, heightMm: config.heightMm };
    return {
      ...size,
      background: template?.background ?? '#ffffff',
      elements: template ? instantiateTemplate(template, { ...size, safeMarginMm: product.print.safeMarginMm }) : [],
    };
  }, [valid, config.widthMm, config.heightMm, template, product.print.safeMarginMm]);

  const designHref = `/design/${product.slug}?${configToParams(config, templateId ? { t: templateId } : {})}`;
  const startUpload = () => {
    if (!user) return navigate(`/login?next=${encodeURIComponent(`/products/${product.slug}?${configToParams(config)}`)}`);
    setUploadOpen(true);
  };
  const material = product.materials.find((m) => m.key === config.materialKey);

  return (
    <div>
      <div className="container-page pt-6 sm:pt-8">
        {/* meta rule doubles as the breadcrumb */}
        <nav aria-label="Breadcrumb" className="border-b border-ink pb-3">
          <ol className="flex flex-wrap items-center gap-1.5 font-mono text-2xs tracking-[0.14em] text-muted uppercase">
            <li>
              <Link to="/shop" className="inline-block py-1.5 hover:text-ink">
                Catalogue
              </Link>
            </li>
            <ChevronRight className="h-3 w-3 text-faint" aria-hidden />
            <li>
              <Link to={`/shop/${product.division.key}`} className="inline-block py-1.5 hover:text-ink">
                {product.division.name}
              </Link>
            </li>
            <ChevronRight className="h-3 w-3 text-faint" aria-hidden />
            <li className="text-ink" aria-current="page">
              {product.name}
            </li>
          </ol>
        </nav>

        <header className="grid gap-6 pt-8 pb-8 lg:grid-cols-12 lg:items-end lg:gap-8 lg:pt-12">
          <h1 className="text-display-1 font-semibold lg:col-span-8">{product.name}</h1>
          <p className="max-w-md text-[17px] leading-relaxed text-ink-2 lg:col-span-4 lg:pb-2">{product.summary}</p>
        </header>
      </div>

      <div className="container-page grid gap-10 lg:grid-cols-12 lg:gap-8">
        {/* Stage */}
        <div className="min-w-0 space-y-12 lg:col-span-7">
          <Stage product={product} preview={preview} config={config} />

          {templates.length > 0 && (
            <section aria-labelledby="tpl-heading">
              <div className="flex items-baseline justify-between border-b border-line pb-3">
                <h2 id="tpl-heading" className="eyebrow">
                  <span className="text-ink">A</span> — Start from a layout
                </h2>
                <span className="text-xs text-muted">Reflows to any size</span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4">
                {templates.map((t) => {
                  const active = t._id === templateId;
                  const thumb = valid
                    ? { widthMm: config.widthMm, heightMm: config.heightMm, background: t.background, elements: instantiateTemplate(t, { widthMm: config.widthMm, heightMm: config.heightMm, safeMarginMm: product.print.safeMarginMm }) }
                    : null;
                  return (
                    <button
                      key={t._id}
                      type="button"
                      onClick={() => setTemplateId(t._id)}
                      aria-pressed={active}
                      className={cn('group text-left', active ? 'text-ink' : 'text-ink-2')}
                    >
                      <div className={cn('grid aspect-square place-items-center bg-sunken p-3 ring-inset transition-[box-shadow]', active ? 'ring-2 ring-ink' : 'ring-1 ring-line group-hover:ring-line-strong')}>
                        {thumb && <ArtworkPreview design={thumb} cornerRadiusMm={product.print.cornerRadiusMm} shadow={false} className="max-h-full max-w-full" title={t.name} />}
                      </div>
                      <span className="mt-2 flex items-center gap-1.5 text-xs font-medium">
                        {active && <Check className="h-3.5 w-3.5 text-accent" aria-hidden />}
                        <span className="truncate">{t.name}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        {/* Configuration */}
        <div id="configure" className="scroll-mt-20 lg:col-span-5">
          <div className="space-y-8 lg:sticky lg:top-24">
            <div>
              <p className="eyebrow mb-5 border-b border-line pb-3">
                <span className="text-ink">B</span> — Configure
              </p>
              <ConfiguratorControls product={product} config={config} onChange={setConfig} errors={errors} />
            </div>
            <Receipt title={`${config.widthMm} × ${config.heightMm} mm${material ? ` · ${material.label}` : ''}`} subtitle={product.name}>
              {price ? <PriceSummary price={price} /> : <Alert tone="warning" title="Check your options">{errors[0]}</Alert>}
              <div className="mt-6 grid gap-2">
                <Button as={valid ? Link : 'button'} to={valid ? designHref : undefined} disabled={!valid} variant="primary" size="lg" icon={PenTool} className="justify-center">
                  Design online
                </Button>
                <Button variant="secondary" size="lg" icon={FileUp} disabled={!valid} onClick={startUpload} className="justify-center">
                  Upload print-ready artwork
                </Button>
              </div>
              <p className="mt-4 flex items-center gap-2 text-xs text-muted">
                <ShieldCheck className="h-4 w-4 shrink-0 text-success" aria-hidden />
                You approve a proof before anything is printed.
              </p>
            </Receipt>
          </div>
        </div>
      </div>

      <SpecSheet product={product} />

      <MobilePriceBar price={price} error={errors[0]} designHref={designHref} valid={valid} />

      {uploadOpen && price && <UploadArtworkModal product={product} config={config} price={price} onClose={() => setUploadOpen(false)} />}
    </div>
  );
}

/**
 * The hero plate. A selector switches between the live preview (with dimension lines
 * and crop marks) and photographs of real jobs made with this product.
 */
function Stage({ product, preview, config }) {
  const work = useWorkImages();
  const shots = work.shots.filter((s) => s.item.product?._id === product._id).slice(0, 3);
  const [view, setView] = useState('preview');
  const shot = shots.find((s) => s.item._id === view);
  const ratio = config.widthMm / config.heightMm;

  return (
    <figure>
      <div className="relative overflow-hidden bg-sunken">
        <div className="bg-blueprint absolute inset-0 opacity-60 [background-size:24px_24px]" aria-hidden />
        <div className="relative grid min-h-[22rem] place-items-center px-10 pt-16 pb-14 sm:min-h-[32rem] sm:px-16">
          {/* live preview with dimension lines */}
          <div className={cn('w-full transition-opacity duration-500 ease-out-quart', view === 'preview' ? 'opacity-100' : 'pointer-events-none absolute opacity-0')} aria-hidden={view !== 'preview'}>
            {preview ? (
              <div className="relative mx-auto" style={{ aspectRatio: `${ratio}`, width: `min(100%, calc(22rem * ${ratio}))` }}>
                <CropMarks className="h-full w-full" offset={14}>
                  <ArtworkPreview design={preview} cornerRadiusMm={product.print.cornerRadiusMm} className="block h-full w-full" title={`${product.name} preview`} />
                </CropMarks>
                <Dimension label={`${config.widthMm} mm`} className="absolute inset-x-0 -top-9" />
                <Dimension label={`${config.heightMm} mm`} vertical className="absolute inset-y-0 -right-9" />
              </div>
            ) : (
              <p className="text-center text-sm text-muted">Adjust the size to see a preview.</p>
            )}
          </div>
          {shots.map((s) => (
            <img
              key={s.item._id}
              src={s.src}
              alt={s.alt}
              width={s.width}
              height={s.height}
              loading="lazy"
              className={cn('absolute inset-0 h-full w-full object-cover transition-[opacity,transform] duration-700 ease-out-quart', view === s.item._id ? 'scale-100 opacity-100' : 'scale-[1.03] opacity-0')}
            />
          ))}
        </div>
        <span className="absolute top-4 left-4 bg-ink px-2 py-1 font-mono text-2xs text-on-ink">{shot ? `Made here — ${shot.alt}` : 'Live preview'}</span>
        <span className="absolute right-4 bottom-4 bg-paper/90 px-2 py-1 font-mono text-2xs text-muted">
          {shot ? shot.item.specs : `+ ${product.print.bleedMm} mm bleed at print`}
        </span>
      </div>

      {shots.length > 0 && (
        <div className="mt-3 flex gap-3" role="group" aria-label="Choose a view">
          <StageThumb active={view === 'preview'} onClick={() => setView('preview')} label="Live preview">
            {preview && <ArtworkPreview design={preview} cornerRadiusMm={product.print.cornerRadiusMm} shadow={false} className="max-h-full max-w-full" title="" />}
          </StageThumb>
          {shots.map((s) => (
            <StageThumb key={s.item._id} active={view === s.item._id} onClick={() => setView(s.item._id)} label={s.alt}>
              <img src={s.src} alt="" loading="lazy" className="h-full w-full object-cover" />
            </StageThumb>
          ))}
        </div>
      )}
    </figure>
  );
}

function StageThumb({ active, onClick, label, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={label}
      title={label}
      className={cn('grid h-16 w-20 place-items-center overflow-hidden bg-sunken p-1 ring-inset transition-[box-shadow,opacity] sm:h-20 sm:w-24', active ? 'ring-2 ring-ink' : 'opacity-70 ring-1 ring-line hover:opacity-100')}
    >
      {children}
    </button>
  );
}

/** A technical-drawing dimension line with end ticks. */
function Dimension({ label, vertical = false, className }) {
  return (
    <div className={cn('flex items-center text-muted', vertical ? 'w-6 flex-col' : 'h-6', className)} aria-hidden>
      <span className={cn('shrink-0 bg-current', vertical ? 'h-px w-3' : 'h-3 w-px')} />
      <span className={cn('flex-1 bg-current/50', vertical ? 'w-px' : 'h-px')} />
      <span className={cn('num shrink-0 bg-sunken px-1.5 font-mono text-2xs text-ink', vertical && '[writing-mode:vertical-rl]')}>{label}</span>
      <span className={cn('flex-1 bg-current/50', vertical ? 'w-px' : 'h-px')} />
      <span className={cn('shrink-0 bg-current', vertical ? 'h-px w-3' : 'h-3 w-px')} />
    </div>
  );
}

/** Technical data and the product story, set as a printer's spec sheet. */
function SpecSheet({ product }) {
  const { sizing, quantity, print } = product;
  const rows = [
    ['Size range', `${sizing.minMm}–${sizing.maxMm} mm`],
    ['Orientation', sizing.orientations?.join(' / ') ?? 'any'],
    ['Quantity', `${number(quantity.min)}–${number(quantity.max)} units`],
    ['Bleed', `${print.bleedMm} mm each edge`],
    ['Safe margin', `${print.safeMarginMm} mm`],
    ['Output', `${print.dpi} dpi, vector PDF + PNG`],
    ['Corners', print.cornerRadiusMm ? `${print.cornerRadiusMm} mm radius` : 'square'],
    ['Turnaround', `${product.turnaroundDays} working days after approval`],
  ];
  return (
    <section className="container-page pt-24" aria-labelledby="spec-heading">
      <SectionHead index={1} kicker="Specification" id="spec-heading" title="Built to a spec, not a guess." intro={product.description} />
      <div className="mt-12 grid gap-12 lg:grid-cols-12 lg:gap-8">
        <dl className="lg:col-span-6 lg:col-start-4">
          {rows.map(([k, v]) => (
            <div key={k} className="grid grid-cols-[9rem_1fr] gap-4 border-b border-line py-3 text-sm sm:grid-cols-[12rem_1fr]">
              <dt className="font-mono text-2xs tracking-[0.12em] text-muted uppercase">{k}</dt>
              <dd className="num text-ink first-letter:uppercase">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="space-y-8 lg:col-span-3">
          <div>
            <p className="eyebrow mb-3">Materials</p>
            <ul className="space-y-3">
              {product.materials.map((m) => (
                <li key={m.key} className="border-l-2 border-accent pl-3">
                  <p className="text-sm font-medium">{m.label}</p>
                  {m.description && <p className="text-xs text-muted">{m.description}</p>}
                </li>
              ))}
            </ul>
          </div>
          {(product.highlights?.length > 0 || product.supportsVariableData) && (
            <div>
              <p className="eyebrow mb-3">Included</p>
              <ul className="space-y-2">
                {product.highlights?.map((h) => (
                  <li key={h} className="flex items-start gap-2 text-sm">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
                    {h}
                  </li>
                ))}
                {product.supportsVariableData && (
                  <li className="flex items-start gap-2 text-sm">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
                    Personalise every piece from a CSV
                  </li>
                )}
              </ul>
            </div>
          )}
        </div>
      </div>
      <Reveal className="mt-16 flex flex-wrap items-center justify-between gap-4 bg-ink px-6 py-6 text-on-ink sm:px-8">
        <p className="font-display text-xl font-semibold sm:text-2xl">Ready when you are — proofs within one working day.</p>
        <Button as="a" href="#configure" variant="primary" size="lg">
          Configure yours
        </Button>
      </Reveal>
    </section>
  );
}

/** Phones: the total and the primary action stay in reach while the options scroll. */
function MobilePriceBar({ price, error, designHref, valid }) {
  return (
    <div data-mobile-bar className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_-12px_rgb(22_24_26/0.25)] backdrop-blur-md lg:hidden">
      <div className="mx-auto flex max-w-xl items-center gap-3">
        <a href="#configure" className="min-w-0 flex-1" aria-label="Review options and price breakdown">
          {price ? (
            <>
              <span className="num block font-display text-lg leading-tight font-semibold">{money(price.total, price.currency)}</span>
              <span className="num block truncate text-2xs text-muted">
                {number(price.quantity)} × {money(price.unitGross, price.currency)} · inc. VAT
              </span>
            </>
          ) : (
            <span className="line-clamp-2 text-xs text-warning">{error}</span>
          )}
        </a>
        <Button as={valid ? Link : 'button'} to={valid ? designHref : undefined} disabled={!valid} variant="primary" size="lg" icon={PenTool}>
          Design online
        </Button>
      </div>
    </div>
  );
}

function UploadArtworkModal({ product, config, price, onClose }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [progress, setProgress] = useState(0);
  const [file, setFile] = useState(null);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const upload = async (picked) => {
    setError(null);
    setFile(null);
    try {
      setFile(await assetApi.upload(picked, 'artwork', setProgress));
    } catch (err) {
      setError(err.message);
    } finally {
      setProgress(0);
    }
  };

  const createOrder = async () => {
    setSubmitting(true);
    try {
      const order = await orderApi.create({ productId: product._id, configuration: config, artwork: { source: 'upload', uploadId: file._id } });
      navigate(`/checkout/${order._id}`);
    } catch (err) {
      toast.error('We could not create your order', err.errors?.[0]?.message ?? err.message);
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open
      onClose={() => !submitting && onClose()}
      title="Upload your artwork"
      description={`${config.widthMm} × ${config.heightMm} mm plus ${product.print.bleedMm} mm bleed on each side. PDF, SVG, AI or PNG up to 25 MB.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button variant="primary" disabled={!file} loading={submitting} onClick={createOrder}>
            Continue to checkout
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <FileDropzone accept=".pdf,.svg,.ai,.png,application/pdf,image/svg+xml,image/png" onFile={upload} progress={progress} title="Drop your artwork here" />
        {error && <Alert tone="danger" title="That file didn't work">{error}</Alert>}
        {file && (
          <Alert tone="success" title={file.originalName}>
            Uploaded. Our studio checks it against the print spec and sends you a proof to approve.
          </Alert>
        )}
        <PriceSummary price={price} compact />
      </div>
    </Modal>
  );
}

function ProductSkeleton() {
  return (
    <div className="container-page pt-8 pb-10">
      <Skeleton className="h-4 w-full" />
      <Skeleton className="mt-12 h-20 w-2/3" />
      <div className="mt-10 grid gap-8 lg:grid-cols-12">
        <Skeleton className="h-[32rem] lg:col-span-7" />
        <Skeleton className="h-[34rem] lg:col-span-5" />
      </div>
    </div>
  );
}
