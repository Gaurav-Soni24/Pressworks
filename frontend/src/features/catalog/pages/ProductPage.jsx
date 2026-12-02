import { calculatePrice, instantiateTemplate, validateConfiguration } from '@pressworks/shared';
import { useQuery } from '@tanstack/react-query';
import { Check, Clock, FileUp, PenTool, ShieldCheck } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArtworkPreview } from '@/components/shared/Artwork';
import { FileDropzone } from '@/components/shared/FileDropzone';
import { PageHeader } from '@/components/shared/PageHeader';
import { PriceSummary } from '@/components/shared/PriceSummary';
import { Alert, Button, ErrorState, Modal, Panel, Skeleton, useToast } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { useDebounce } from '@/hooks/useDebounce';
import { cn } from '@/lib/cn';
import { keys } from '@/lib/queryClient';
import { assetApi, catalogApi, orderApi } from '@/services';
import { ConfiguratorControls } from '../components/ConfiguratorControls';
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

  return (
    <div className="container-page py-8 sm:py-10">
      <PageHeader
        breadcrumbs={[
          { label: 'Products', to: '/shop' },
          { label: product.division.name, to: `/shop/${product.division.key}` },
          { label: product.name },
        ]}
        title={product.name}
        description={product.summary}
      />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_26rem]">
        {/* Preview column */}
        <div className="space-y-6">
          <div className="relative grid min-h-80 place-items-center overflow-hidden rounded-xl border border-line bg-sunken p-8 sm:min-h-[28rem]">
            <div className="absolute inset-0 opacity-50" style={{ backgroundImage: 'linear-gradient(var(--color-line) 1px, transparent 1px), linear-gradient(90deg, var(--color-line) 1px, transparent 1px)', backgroundSize: '24px 24px' }} aria-hidden />
            {preview ? (
              <div className="relative flex h-full max-h-96 w-full items-center justify-center">
                <ArtworkPreview design={preview} cornerRadiusMm={product.print.cornerRadiusMm} className="max-h-80 w-auto max-w-full sm:max-h-96" title={`${product.name} preview`} />
              </div>
            ) : (
              <p className="relative text-sm text-muted">Adjust the size to see a preview.</p>
            )}
            <span className="num absolute bottom-3 left-3 rounded-sm bg-white/85 px-2 py-1 font-mono text-2xs text-muted">
              {config.widthMm} × {config.heightMm} mm · {product.print.bleedMm} mm bleed added at print
            </span>
          </div>

          {templates.length > 0 && (
            <section aria-labelledby="tpl-heading">
              <div className="flex items-baseline justify-between">
                <h2 id="tpl-heading" className="text-[13px] font-semibold">Start from a template</h2>
                <span className="text-xs text-muted">Every template reflows to your size</span>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4">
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
                      className={cn('rounded-md border bg-white p-2 text-left transition-colors', active ? 'border-ink ring-1 ring-ink' : 'border-line hover:border-line-strong')}
                    >
                      <div className="grid aspect-square place-items-center rounded-sm bg-sunken p-2">
                        {thumb && <ArtworkPreview design={thumb} cornerRadiusMm={product.print.cornerRadiusMm} shadow={false} className="max-h-full max-w-full" title={t.name} />}
                      </div>
                      <span className="mt-1.5 block truncate text-xs font-medium">{t.name}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          <section className="grid gap-6 border-t border-line pt-6 sm:grid-cols-2">
            <div>
              <h2 className="text-[13px] font-semibold">About this product</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-2">{product.description}</p>
            </div>
            <ul className="space-y-2">
              {product.highlights?.map((h) => (
                <li key={h} className="flex items-start gap-2 text-sm">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
                  {h}
                </li>
              ))}
              <li className="flex items-start gap-2 text-sm">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden />
                Dispatched in {product.turnaroundDays} working days after proof approval
              </li>
              {product.supportsVariableData && (
                <li className="flex items-start gap-2 text-sm">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
                  Variable data: personalise every piece from a CSV
                </li>
              )}
            </ul>
          </section>
        </div>

        {/* Configuration column */}
        <div className="lg:sticky lg:top-24 lg:self-start">
          <Panel className="p-5">
            <ConfiguratorControls product={product} config={config} onChange={setConfig} errors={errors} />
            <div className="mt-6 border-t border-line pt-5">
              {price ? <PriceSummary price={price} /> : <Alert tone="warning" title="Check your options">{errors[0]}</Alert>}
            </div>
            <div className="mt-5 grid gap-2">
              <Button as={valid ? Link : 'button'} to={valid ? designHref : undefined} disabled={!valid} variant="primary" size="lg" icon={PenTool} className="justify-center">
                Design online
              </Button>
              <Button variant="secondary" size="lg" icon={FileUp} disabled={!valid} onClick={startUpload} className="justify-center">
                Upload print-ready artwork
              </Button>
            </div>
            <p className="mt-4 flex items-center gap-2 text-xs text-muted">
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden />
              You approve a proof before anything is printed.
            </p>
          </Panel>
        </div>
      </div>

      {uploadOpen && price && <UploadArtworkModal product={product} config={config} price={price} onClose={() => setUploadOpen(false)} />}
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
    <div className="container-page py-10">
      <Skeleton className="h-4 w-48" />
      <Skeleton className="mt-4 h-8 w-72" />
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_26rem]">
        <Skeleton className="h-[28rem] rounded-xl" />
        <Skeleton className="h-[34rem] rounded-xl" />
      </div>
    </div>
  );
}
