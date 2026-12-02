import { zodResolver } from '@hookform/resolvers/zod';
import { calculatePrice } from '@pressworks/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, LayoutTemplate, Pencil, Plus, Save, Star, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { TemplatePreview } from '@/components/shared/Artwork';
import { PageHeader } from '@/components/shared/PageHeader';
import {
  Alert,
  Badge,
  Button,
  Checkbox,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Field,
  Input,
  PageSpinner,
  Panel,
  PanelHeader,
  Select,
  Switch,
  Textarea,
  useToast,
} from '@/components/ui';
import { money, number } from '@/lib/format';
import { keys } from '@/lib/queryClient';
import { adminApi } from '@/services';
import { API_TO_FORM_FIELD, EMPTY_PRODUCT, productFormSchema, slugify, toApiPricing, toFormValues, toPayload } from '../lib/productForm';

const errAt = (errors, path) => path.split('.').reduce((node, key) => node?.[key], errors)?.message;

function NumberField({ register, errors, name, label, hint, step = 'any', suffix, className }) {
  return (
    <Field label={label} hint={hint} error={errAt(errors, name)} className={className}>
      {(p) => <Input {...p} type="number" inputMode="decimal" step={step} suffix={suffix} {...register(name, { valueAsNumber: true })} />}
    </Field>
  );
}

/** Live preview of what customers will pay, computed with the same function the API uses. */
function PricePreview({ control }) {
  const values = useWatch({ control });
  const rows = useMemo(() => {
    try {
      const pricing = toApiPricing(values.pricing);
      const product = { ...values, pricing };
      const material = values.materials?.find((m) => m.key) ?? values.materials?.[0];
      const quantities = [...new Set([values.quantity.min, values.quantity.default, ...pricing.volumeTiers.map((t) => t.minQty)])]
        .filter((q) => Number.isFinite(q) && q >= values.quantity.min && q <= values.quantity.max)
        .sort((a, b) => a - b)
        .slice(0, 8);
      return quantities.map((quantity) => ({
        quantity,
        price: calculatePrice(product, {
          widthMm: values.sizing.defaultWidthMm,
          heightMm: values.sizing.defaultHeightMm,
          materialKey: material?.key,
          quantity,
        }),
      }));
    } catch {
      return null;
    }
  }, [values]);

  return (
    <Panel>
      <PanelHeader
        title="Price preview"
        description={`${values.sizing?.defaultWidthMm ?? '—'} × ${values.sizing?.defaultHeightMm ?? '—'} mm · ${values.materials?.[0]?.label || 'first material'}`}
      />
      {!rows?.length ? (
        <p className="p-5 text-sm text-muted">Complete the size, quantity and pricing fields to see a preview.</p>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line text-left">
              <th className="eyebrow px-5 py-2 font-normal">Qty</th>
              <th className="eyebrow px-2 py-2 text-right font-normal">Unit</th>
              <th className="eyebrow px-5 py-2 text-right font-normal">Total inc. VAT</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ quantity, price }) => (
              <tr key={quantity} className="border-b border-line last:border-0">
                <td className="num px-5 py-2">
                  {number(quantity)}
                  {price.discountPct > 0 && (
                    <Badge tone="accent" className="ml-2">
                      −{price.discountPct}%
                    </Badge>
                  )}
                </td>
                <td className="num px-2 py-2 text-right text-ink-2">{money(price.unitGross, price.currency)}</td>
                <td className="num px-5 py-2 text-right font-medium">{money(price.total, price.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="border-t border-line px-5 py-3 text-xs text-muted">Uses the shared pricing engine — identical to the storefront calculator and checkout.</p>
    </Panel>
  );
}

function TemplatesPanel({ product, templates }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [toDelete, setToDelete] = useState(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: keys.admin.product(product._id) });

  const remove = useMutation({
    mutationFn: (id) => adminApi.deleteTemplate(id),
    onSuccess: () => {
      toast.success('Template deleted');
      setToDelete(null);
      refresh();
    },
    onError: (err) => toast.error('Could not delete', err.message),
  });

  const makeDefault = useMutation({
    mutationFn: (t) =>
      adminApi.updateTemplate(t._id, { product: product._id, name: t.name, group: t.group, background: t.background, elements: t.elements, isDefault: true, isActive: t.isActive }),
    onSuccess: (t) => {
      toast.success('Default template set', `${t.name} now opens first in the designer.`);
      refresh();
    },
    onError: (err) => toast.error('Could not update', err.message),
  });

  return (
    <Panel>
      <PanelHeader
        title="Design templates"
        description="Starting layouts customers pick in the designer. Geometry scales to any size."
        actions={
          <Button as={Link} to={`/admin/products/${product._id}/templates/new`} size="sm" icon={Plus}>
            New template
          </Button>
        }
      />
      {templates.length === 0 ? (
        <EmptyState icon={LayoutTemplate} title="No templates yet" description="Customers can still design from a blank canvas or upload artwork." />
      ) : (
        <ul className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-3">
          {templates.map((t) => (
            <li key={t._id} className="flex flex-col rounded-md border border-line bg-white">
              <div className="grid aspect-[4/3] place-items-center bg-sunken p-4">
                <TemplatePreview product={product} template={t} className="max-h-full w-full" />
              </div>
              <div className="flex flex-1 flex-col gap-2 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{t.name}</p>
                    <p className="truncate text-xs text-muted">{t.group || 'General'} · {t.elements.length} elements</p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    {t.isDefault && <Badge tone="accent">Default</Badge>}
                    {!t.isActive && <Badge>Hidden</Badge>}
                  </div>
                </div>
                <div className="mt-auto flex items-center gap-1 pt-1">
                  <Button as={Link} to={`/admin/products/${product._id}/templates/${t._id}`} size="xs" icon={Pencil}>
                    Edit
                  </Button>
                  {!t.isDefault && (
                    <Button size="xs" variant="ghost" icon={Star} loading={makeDefault.isPending && makeDefault.variables?._id === t._id} onClick={() => makeDefault.mutate(t)}>
                      Make default
                    </Button>
                  )}
                  <Button size="icon-sm" variant="danger-ghost" className="ml-auto" aria-label={`Delete ${t.name}`} onClick={() => setToDelete(t)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        onConfirm={() => remove.mutate(toDelete._id)}
        loading={remove.isPending}
        tone="danger"
        title={`Delete “${toDelete?.name}”?`}
        description="Existing orders keep their artwork; customers simply won't see this template any more."
        confirmLabel="Delete template"
      />
    </Panel>
  );
}

function ProductForm({ product, templates, divisions }) {
  const isNew = !product;
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [archiveOpen, setArchiveOpen] = useState(false);

  const form = useForm({ resolver: zodResolver(productFormSchema), defaultValues: product ? toFormValues(product) : EMPTY_PRODUCT, mode: 'onBlur' });
  const { register, handleSubmit, control, setValue, setError, reset, formState } = form;
  const { errors, isDirty, dirtyFields } = formState;

  const highlights = useFieldArray({ control, name: 'highlights' });
  const presets = useFieldArray({ control, name: 'sizing.presets' });
  const materials = useFieldArray({ control, name: 'materials' });
  const tiers = useFieldArray({ control, name: 'pricing.volumeTiers' });

  useEffect(() => {
    if (product) reset(toFormValues(product));
  }, [product, reset]);

  const save = useMutation({
    mutationFn: (values) => (isNew ? adminApi.createProduct(toPayload(values)) : adminApi.updateProduct(product._id, toPayload(values))),
    onSuccess: (saved) => {
      toast.success(isNew ? 'Product created' : 'Product saved', isNew ? 'Now add a design template.' : undefined);
      queryClient.invalidateQueries({ queryKey: keys.admin.products });
      queryClient.invalidateQueries({ queryKey: keys.admin.divisions });
      queryClient.invalidateQueries({ queryKey: keys.divisions });
      if (isNew) navigate(`/admin/products/${saved._id}`, { replace: true });
      else queryClient.invalidateQueries({ queryKey: keys.admin.product(product._id) });
    },
    onError: (err) => {
      Object.entries(err.fieldErrors ?? {}).forEach(([field, message]) => setError(API_TO_FORM_FIELD[field] ?? field, { message }));
      toast.error('Not saved', err.message);
    },
  });

  const archive = useMutation({
    mutationFn: () => adminApi.archiveProduct(product._id),
    onSuccess: () => {
      toast.success('Product archived', 'It is hidden from the storefront; existing orders are unaffected.');
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      queryClient.invalidateQueries({ queryKey: keys.divisions });
      navigate('/admin/products');
    },
    onError: (err) => toast.error('Could not archive', err.message),
  });

  const onSubmit = handleSubmit((v) => save.mutate(v), () => toast.error('Check the form', 'Some fields need attention.'));

  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: 'Products', to: '/admin/products' }, { label: isNew ? 'New product' : product.name }]}
        title={
          <span className="flex flex-wrap items-center gap-3">
            {isNew ? 'New product' : product.name}
            {!isNew && (
              <Badge tone={product.isActive ? 'success' : 'neutral'} dot>
                {product.isActive ? 'Live' : 'Archived'}
              </Badge>
            )}
          </span>
        }
        description="Every size, material and quantity is derived from these parameters — there are no per-variant SKUs."
        actions={
          <>
            {!isNew && product.isActive && (
              <Button variant="danger-ghost" icon={Archive} onClick={() => setArchiveOpen(true)}>
                Archive
              </Button>
            )}
            <Button variant="primary" icon={Save} onClick={onSubmit} loading={save.isPending} disabled={!isNew && !isDirty}>
              {isNew ? 'Create product' : 'Save changes'}
            </Button>
          </>
        }
      />

      <form onSubmit={onSubmit} noValidate className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Panel>
            <PanelHeader title="Basics" />
            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <Field label="Name" required error={errors.name?.message}>
                {(p) => (
                  <Input
                    {...p}
                    {...register('name', {
                      onChange: (e) => isNew && !dirtyFields.slug && setValue('slug', slugify(e.target.value), { shouldValidate: false }),
                    })}
                  />
                )}
              </Field>
              <Field label="URL slug" required hint="Lowercase, numbers and dashes" error={errors.slug?.message}>
                {(p) => <Input {...p} className="font-mono" {...register('slug')} />}
              </Field>
              <Field label="Division" required error={errors.division?.message}>
                {(p) => (
                  <Select {...p} {...register('division')}>
                    <option value="">Choose…</option>
                    {divisions.map((d) => (
                      <option key={d._id} value={d._id}>
                        {d.name}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <NumberField register={register} errors={errors} name="turnaroundDays" label="Turnaround" step="1" suffix="days" />
              <Field label="Summary" className="sm:col-span-2" hint="One line shown on product cards" error={errors.summary?.message}>
                {(p) => <Input {...p} {...register('summary')} />}
              </Field>
              <Field label="Description" className="sm:col-span-2" error={errors.description?.message}>
                {(p) => <Textarea {...p} rows={4} {...register('description')} />}
              </Field>
              <div className="sm:col-span-2">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-[13px] font-medium text-ink-2">Highlights</span>
                  <Button size="xs" variant="ghost" icon={Plus} onClick={() => highlights.append({ value: '' })} disabled={highlights.fields.length >= 8}>
                    Add
                  </Button>
                </div>
                <div className="space-y-2">
                  {highlights.fields.map((f, i) => (
                    <div key={f.id} className="flex gap-2">
                      <Input size="sm" aria-label={`Highlight ${i + 1}`} {...register(`highlights.${i}.value`)} />
                      <Button size="icon-sm" variant="ghost" aria-label="Remove highlight" onClick={() => highlights.remove(i)}>
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                  {highlights.fields.length === 0 && <p className="text-xs text-muted">Short selling points, e.g. “Waterproof vinyl”.</p>}
                </div>
              </div>
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Sizing" description="Customers choose any size inside this range, or a preset." />
            <div className="grid gap-4 p-5 sm:grid-cols-4">
              <NumberField register={register} errors={errors} name="sizing.minMm" label="Min side" suffix="mm" />
              <NumberField register={register} errors={errors} name="sizing.maxMm" label="Max side" suffix="mm" />
              <NumberField register={register} errors={errors} name="sizing.defaultWidthMm" label="Default width" suffix="mm" />
              <NumberField register={register} errors={errors} name="sizing.defaultHeightMm" label="Default height" suffix="mm" />
              <fieldset className="sm:col-span-4">
                <legend className="mb-2 text-[13px] font-medium text-ink-2">Orientations</legend>
                <Controller
                  control={control}
                  name="sizing.orientations"
                  render={({ field }) => (
                    <div className="flex flex-wrap gap-5">
                      {['portrait', 'landscape'].map((o) => (
                        <Checkbox
                          key={o}
                          label={o[0].toUpperCase() + o.slice(1)}
                          checked={field.value.includes(o)}
                          onChange={(e) => field.onChange(e.target.checked ? [...field.value, o] : field.value.filter((x) => x !== o))}
                        />
                      ))}
                    </div>
                  )}
                />
                {errors.sizing?.orientations && <p className="mt-1 text-xs font-medium text-danger">{errors.sizing.orientations.message}</p>}
              </fieldset>
              <div className="sm:col-span-4">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-[13px] font-medium text-ink-2">Size presets</span>
                  <Button size="xs" variant="ghost" icon={Plus} onClick={() => presets.append({ label: '', widthMm: 100, heightMm: 100 })}>
                    Add preset
                  </Button>
                </div>
                <div className="space-y-2">
                  {presets.fields.map((f, i) => (
                    <div key={f.id} className="grid grid-cols-[1fr_6rem_6rem_auto] items-start gap-2">
                      <Input size="sm" placeholder="Label, e.g. A6" aria-label="Preset label" invalid={Boolean(errors.sizing?.presets?.[i]?.label)} {...register(`sizing.presets.${i}.label`)} />
                      <Input size="sm" type="number" aria-label="Preset width (mm)" suffix="w" {...register(`sizing.presets.${i}.widthMm`, { valueAsNumber: true })} />
                      <Input size="sm" type="number" aria-label="Preset height (mm)" suffix="h" {...register(`sizing.presets.${i}.heightMm`, { valueAsNumber: true })} />
                      <Button size="icon-sm" variant="ghost" aria-label="Remove preset" onClick={() => presets.remove(i)}>
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                  {presets.fields.length === 0 && <p className="text-xs text-muted">No presets — customers enter custom dimensions.</p>}
                </div>
              </div>
            </div>
          </Panel>

          <Panel>
            <PanelHeader
              title="Materials"
              description="The multiplier scales the area price, e.g. 1.4 for a premium finish."
              actions={
                <Button size="sm" icon={Plus} onClick={() => materials.append({ key: '', label: '', description: '', priceMultiplier: 1 })}>
                  Add material
                </Button>
              }
            />
            <div className="divide-y divide-line">
              {materials.fields.map((f, i) => {
                const e = errors.materials?.[i];
                return (
                  <div key={f.id} className="grid gap-3 p-5 sm:grid-cols-[1fr_1fr_7rem_auto]">
                    <Field label="Label" error={e?.label?.message}>
                      {(p) => (
                        <Input
                          {...p}
                          size="sm"
                          {...register(`materials.${i}.label`, {
                            onChange: (ev) => !dirtyFields.materials?.[i]?.key && !product?.materials?.[i] && setValue(`materials.${i}.key`, slugify(ev.target.value)),
                          })}
                        />
                      )}
                    </Field>
                    <Field label="Key" error={e?.key?.message}>
                      {(p) => <Input {...p} size="sm" className="font-mono" {...register(`materials.${i}.key`)} />}
                    </Field>
                    <Field label="Multiplier" error={e?.priceMultiplier?.message}>
                      {(p) => <Input {...p} size="sm" type="number" step="0.05" suffix="×" {...register(`materials.${i}.priceMultiplier`, { valueAsNumber: true })} />}
                    </Field>
                    <div className="flex items-end pb-0.5">
                      <Button size="icon-sm" variant="ghost" aria-label="Remove material" onClick={() => materials.remove(i)} disabled={materials.fields.length === 1}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                    <Field label="Description" className="sm:col-span-3" error={e?.description?.message}>
                      {(p) => <Input {...p} size="sm" {...register(`materials.${i}.description`)} />}
                    </Field>
                  </div>
                );
              })}
            </div>
            {errors.materials?.message && <p className="px-5 pb-4 text-xs font-medium text-danger">{errors.materials.message}</p>}
            {errors.materials?.root?.message && <p className="px-5 pb-4 text-xs font-medium text-danger">{errors.materials.root.message}</p>}
          </Panel>

          <Panel>
            <PanelHeader title="Pricing" description="Unit price = max(minimum, base + area × rate × material) − volume discount, plus setup and VAT." />
            <div className="grid gap-4 p-5 sm:grid-cols-3">
              <Field label="Currency" error={errors.pricing?.currency?.message}>
                {(p) => <Input {...p} className="font-mono uppercase" maxLength={3} {...register('pricing.currency')} />}
              </Field>
              <NumberField register={register} errors={errors} name="pricing.basePounds" label="Base unit price" step="0.01" suffix="£" />
              <NumberField register={register} errors={errors} name="pricing.pricePerCm2" label="Rate per cm²" step="0.01" suffix="p" hint="In pence" />
              <NumberField register={register} errors={errors} name="pricing.minUnitPounds" label="Minimum unit price" step="0.01" suffix="£" />
              <NumberField register={register} errors={errors} name="pricing.setupPounds" label="Setup fee (per order)" step="0.01" suffix="£" />
              <NumberField register={register} errors={errors} name="pricing.vatPct" label="VAT rate" step="0.1" suffix="%" />
            </div>
            <div className="border-t border-line p-5">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[13px] font-medium text-ink-2">Volume discount tiers</span>
                <Button size="xs" variant="ghost" icon={Plus} onClick={() => tiers.append({ minQty: 250, discountPct: 15 })} disabled={tiers.fields.length >= 10}>
                  Add tier
                </Button>
              </div>
              <div className="space-y-2">
                {tiers.fields.map((f, i) => (
                  <div key={f.id} className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="text-muted">From</span>
                    <Input size="sm" type="number" className="w-28" aria-label="Minimum quantity" invalid={Boolean(errors.pricing?.volumeTiers?.[i]?.minQty)} {...register(`pricing.volumeTiers.${i}.minQty`, { valueAsNumber: true })} />
                    <span className="text-muted">units, take</span>
                    <Input size="sm" type="number" className="w-24" suffix="%" aria-label="Discount percentage" invalid={Boolean(errors.pricing?.volumeTiers?.[i]?.discountPct)} {...register(`pricing.volumeTiers.${i}.discountPct`, { valueAsNumber: true })} />
                    <span className="text-muted">off</span>
                    <Button size="icon-sm" variant="ghost" aria-label="Remove tier" onClick={() => tiers.remove(i)}>
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
                {tiers.fields.length === 0 && <p className="text-xs text-muted">No volume discounts.</p>}
              </div>
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="Quantity & print specification" description="Print values drive the designer guides and the generated production files." />
            <div className="grid gap-4 p-5 sm:grid-cols-3">
              <NumberField register={register} errors={errors} name="quantity.min" label="Min quantity" step="1" />
              <NumberField register={register} errors={errors} name="quantity.max" label="Max quantity" step="1" />
              <NumberField register={register} errors={errors} name="quantity.default" label="Default quantity" step="1" />
              <NumberField register={register} errors={errors} name="print.bleedMm" label="Bleed" suffix="mm" />
              <NumberField register={register} errors={errors} name="print.safeMarginMm" label="Safe margin" suffix="mm" />
              <NumberField register={register} errors={errors} name="print.dpi" label="Raster resolution" step="1" suffix="dpi" />
              <NumberField register={register} errors={errors} name="print.cornerRadiusMm" label="Corner radius" suffix="mm" />
              <NumberField register={register} errors={errors} name="sortOrder" label="Sort order" step="1" />
            </div>
          </Panel>
        </div>

        <div className="space-y-6 xl:sticky xl:top-20 xl:self-start">
          <Panel>
            <PanelHeader title="Availability" />
            <div className="space-y-4 p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium">Live in storefront</p>
                  <p className="text-xs text-muted">Archived products stay on past orders.</p>
                </div>
                <Controller control={control} name="isActive" render={({ field }) => <Switch checked={field.value} onChange={field.onChange} label="Live in storefront" />} />
              </div>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium">Variable data (CSV)</p>
                  <p className="text-xs text-muted">e.g. race numbers or names merged per item.</p>
                </div>
                <Controller
                  control={control}
                  name="supportsVariableData"
                  render={({ field }) => <Switch checked={field.value} onChange={field.onChange} label="Supports variable data" />}
                />
              </div>
            </div>
          </Panel>
          <PricePreview control={control} />
          {!isNew && isDirty && <Alert tone="warning">You have unsaved changes.</Alert>}
        </div>
        <button type="submit" className="hidden" />
      </form>

      {!isNew && (
        <div className="mt-6">
          <TemplatesPanel product={product} templates={templates} />
        </div>
      )}

      {!isNew && (
        <ConfirmDialog
          open={archiveOpen}
          onClose={() => setArchiveOpen(false)}
          onConfirm={() => archive.mutate()}
          loading={archive.isPending}
          tone="danger"
          title={`Archive ${product.name}?`}
          description="It disappears from the storefront. Orders, proofs and production files already placed are not affected, and you can reactivate it later."
          confirmLabel="Archive product"
        />
      )}
    </>
  );
}

export default function ProductEditorPage() {
  const { productId } = useParams();
  const isNew = productId === 'new';
  const divisionsQuery = useQuery({ queryKey: keys.admin.divisions, queryFn: adminApi.divisions });
  const productQuery = useQuery({ queryKey: keys.admin.product(productId), queryFn: () => adminApi.product(productId), enabled: !isNew });

  const error = divisionsQuery.error ?? productQuery.error;
  if (error) return <ErrorState error={error} onRetry={() => (divisionsQuery.refetch(), productQuery.refetch())} title="Could not load the product" />;
  if (divisionsQuery.isLoading || (!isNew && productQuery.isLoading)) return <PageSpinner />;

  return (
    <ProductForm
      key={productId}
      product={isNew ? null : productQuery.data.product}
      templates={isNew ? [] : productQuery.data.templates}
      divisions={divisionsQuery.data}
    />
  );
}
