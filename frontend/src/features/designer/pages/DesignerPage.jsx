import { calculatePrice, extractVariables, instantiateTemplate, layoutText, validateConfiguration } from '@pressworks/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Save } from 'lucide-react';
import { useCallback, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { sampleRow } from '@/components/shared/Artwork';
import { Button, ErrorState, PageSpinner, useToast } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { money } from '@/lib/format';
import { keys } from '@/lib/queryClient';
import { measureText } from '@/lib/textMeasure';
import { catalogApi, designApi, orderApi } from '@/services';
import { DesignerShell } from '../components/DesignerShell';
import { VariableDataModal } from '../components/VariableDataModal';

const draftKey = (slug) => `pw:draft:${slug}`;

function readDraft(slug) {
  try {
    return JSON.parse(sessionStorage.getItem(draftKey(slug)) ?? 'null');
  } catch {
    return null;
  }
}

/** Resolves the configuration from the URL, falling back to product defaults when invalid. */
function resolveConfiguration(product, params, saved) {
  const num = (k) => (params.get(k) !== null ? Number(params.get(k)) : undefined);
  const config = {
    widthMm: num('w') ?? saved?.widthMm ?? product.sizing.defaultWidthMm,
    heightMm: num('h') ?? saved?.heightMm ?? product.sizing.defaultHeightMm,
    materialKey: params.get('m') ?? saved?.materialKey ?? product.materials[0].key,
    quantity: num('q') ?? saved?.quantity ?? product.quantity.default,
  };
  if (!product.materials.some((m) => m.key === config.materialKey)) config.materialKey = product.materials[0].key;
  return validateConfiguration(product, config).length
    ? { widthMm: product.sizing.defaultWidthMm, heightMm: product.sizing.defaultHeightMm, materialKey: config.materialKey, quantity: product.quantity.default }
    : config;
}

export default function DesignerPage() {
  const { slug } = useParams();
  const [params, setParams] = useSearchParams();
  const designId = params.get('designId');
  const { user } = useAuth();

  const productQuery = useQuery({ queryKey: keys.product(slug), queryFn: () => catalogApi.product(slug) });
  const savedQuery = useQuery({ queryKey: keys.design(designId), queryFn: () => designApi.get(designId), enabled: Boolean(designId && user) });

  if (productQuery.isLoading || (designId && user && savedQuery.isLoading)) return <PageSpinner />;
  if (productQuery.error) return <ErrorState error={productQuery.error} onRetry={productQuery.refetch} />;
  if (savedQuery.error) return <ErrorState error={savedQuery.error} onRetry={savedQuery.refetch} />;

  return <Workspace key={designId ?? 'new'} data={productQuery.data} saved={savedQuery.data} params={params} setParams={setParams} />;
}

function Workspace({ data, saved, params, setParams }) {
  const { product, templates } = data;
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [designId, setDesignId] = useState(saved?._id ?? null);
  const [name, setName] = useState(saved?.name ?? `${product.name} design`);
  const [csvDesign, setCsvDesign] = useState(null);
  const [busy, setBusy] = useState(null);
  const latest = useRef(null);

  const configuration = useMemo(() => resolveConfiguration(product, params, saved), [product, params, saved]);
  const material = product.materials.find((m) => m.key === configuration.materialKey);
  const price = calculatePrice(product, configuration);

  const initialDesign = useMemo(() => {
    if (saved) return { widthMm: saved.widthMm, heightMm: saved.heightMm, background: saved.background, elements: saved.elements };
    const draft = params.get('restore') ? readDraft(product.slug) : null;
    if (draft?.design) return draft.design;
    const template = templates.find((t) => t._id === params.get('t')) ?? templates.find((t) => t.isDefault) ?? templates[0];
    const size = { widthMm: configuration.widthMm, heightMm: configuration.heightMm };
    return {
      ...size,
      background: template?.background ?? '#ffffff',
      elements: template ? instantiateTemplate(template, { ...size, safeMarginMm: product.print.safeMarginMm }) : [],
    };
    // The initial document is computed once per workspace.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onStateChange = useCallback((state) => {
    latest.current = state;
  }, []);

  const requireAuth = (design) => {
    sessionStorage.setItem(draftKey(product.slug), JSON.stringify({ design }));
    const next = new URLSearchParams(params);
    next.set('restore', '1');
    toast.info('Create a free account to continue', 'Your design is kept while you sign in.');
    navigate(`/login?next=${encodeURIComponent(`/design/${product.slug}?${next}`)}`);
  };

  const save = async (design, markSaved) => {
    if (!user) return requireAuth(design);
    setBusy('save');
    try {
      const body = { name, background: design.background, elements: design.elements, materialKey: configuration.materialKey, quantity: configuration.quantity };
      const result = designId
        ? await designApi.update(designId, body)
        : await designApi.create({ ...body, productId: product._id, widthMm: design.widthMm, heightMm: design.heightMm });
      if (!designId) {
        setDesignId(result._id);
        const next = new URLSearchParams(params);
        next.set('designId', result._id);
        next.delete('restore');
        setParams(next, { replace: true });
      }
      markSaved();
      queryClient.invalidateQueries({ queryKey: ['designs'] });
      toast.success('Design saved', 'Find it any time under Saved designs.');
    } catch (err) {
      toast.error('Could not save', err.message);
    } finally {
      setBusy(null);
    }
  };

  const placeOrder = async (design, csvAsset) => {
    setBusy('order');
    try {
      const order = await orderApi.create({
        productId: product._id,
        configuration,
        artwork: { source: 'designer', design, designId: designId ?? undefined, name },
        variableDataId: csvAsset?._id,
      });
      sessionStorage.removeItem(draftKey(product.slug));
      navigate(`/checkout/${order._id}`);
    } catch (err) {
      toast.error('We could not create your order', err.errors?.[0]?.message ?? err.message);
      setBusy(null);
    }
  };

  const proceed = (design, variables) => {
    if (!user) return requireAuth(design);
    const row = sampleRow(design.elements);
    const overflow = design.elements.some((el) => el.type === 'text' && layoutText(el, measureText, row).overflow);
    if (overflow) return toast.error('Some text does not fit', 'Fix the red-outlined text boxes before continuing.');
    if (!design.elements.length) return toast.error('Your design is empty', 'Add some text or an image first.');
    if (variables.length) return setCsvDesign(design);
    return placeOrder(design);
  };

  const back = `/products/${product.slug}?${new URLSearchParams({ w: configuration.widthMm, h: configuration.heightMm, m: configuration.materialKey, q: configuration.quantity })}`;

  return (
    <>
      <DesignerShell
        product={product}
        initialDesign={initialDesign}
        templates={templates}
        title={
          <input
            value={name}
            onChange={(e) => setName(e.target.value.slice(0, 80))}
            aria-label="Design name"
            className="-mx-1 min-h-10 w-full max-w-64 rounded-sm bg-transparent px-1 text-base font-semibold outline-none dense:min-h-0 dense:text-[15px] hover:bg-sunken focus:bg-white focus:ring-2 focus:ring-ink/10"
          />
        }
        subtitle={`${product.name} · ${configuration.widthMm}×${configuration.heightMm} mm · ${material?.label}`}
        backTo={back}
        canUpload={Boolean(user)}
        onRequireAuth={() => requireAuth(latest.current?.design ?? initialDesign)}
        onStateChange={onStateChange}
        specs={[
          ['Size', `${configuration.widthMm} × ${configuration.heightMm} mm`],
          ['Material', material?.label],
          ['Quantity', configuration.quantity],
        ]}
        renderActions={({ design, dirty, markSaved, variables }) => (
          <>
            <span className="num text-right">
              <span className="block font-display text-sm font-semibold">{variables.length ? 'Priced by CSV' : money(price.total, price.currency)}</span>
              <span className="block text-2xs text-muted">{variables.length ? 'one piece per row' : 'incl. VAT'}</span>
            </span>
            <Button variant="secondary" size="sm" icon={Save} onClick={() => save(design, markSaved)} loading={busy === 'save'}>
              {dirty || !designId ? 'Save' : 'Saved'}
            </Button>
            <Button variant="primary" size="sm" iconRight={ArrowRight} onClick={() => proceed(design, variables)} loading={busy === 'order'}>
              Continue
            </Button>
          </>
        )}
        renderMobileActions={({ design, dirty, markSaved, variables }) => (
          <>
            <span className="num mr-auto min-w-0">
              <span className="block font-display text-base font-semibold">{variables.length ? 'Priced by CSV' : money(price.total, price.currency)}</span>
              <span className="block truncate text-2xs text-muted">{variables.length ? 'one piece per row' : `${configuration.quantity} pcs · incl. VAT`}</span>
            </span>
            <Button variant="secondary" size="icon" onClick={() => save(design, markSaved)} loading={busy === 'save'} aria-label={dirty || !designId ? 'Save design' : 'Design saved'}>
              <Save className="h-4 w-4" />
            </Button>
            <Button variant="primary" iconRight={ArrowRight} onClick={() => proceed(design, variables)} loading={busy === 'order'}>
              Continue
            </Button>
          </>
        )}
      />
      {csvDesign && (
        <VariableDataModal
          open
          onClose={() => setCsvDesign(null)}
          variables={extractVariables(csvDesign.elements)}
          product={product}
          configuration={configuration}
          submitting={busy === 'order'}
          onConfirm={(csv) => placeOrder(csvDesign, csv)}
        />
      )}
    </>
  );
}
