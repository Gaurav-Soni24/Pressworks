import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { FileDropzone } from '@/components/shared/FileDropzone';
import { Button, Field, Input, Modal, Select, Switch, Textarea, useToast } from '@/components/ui';
import { assetUrl } from '@/lib/api';
import { keys } from '@/lib/queryClient';
import { adminApi, assetApi } from '@/services';
import { galleryFormValues, idOf, toGalleryPayload } from '../lib/gallery';

const schema = z.object({
  division: z.string().min(1, 'Choose a division'),
  product: z.string(),
  title: z.string().trim().min(2, 'Enter a title').max(100),
  client: z.string().trim().max(100),
  description: z.string().trim().max(400),
  specs: z.string().trim().max(160),
  image: z.string().min(1, 'Upload a photo'),
  isPublished: z.boolean(),
  sortOrder: z.number({ error: 'Enter a number' }).int(),
});

const EMPTY = { division: '', product: '', title: '', client: '', description: '', specs: '', image: '', isPublished: true, sortOrder: 0 };

/** Create or edit a portfolio item shown in the public gallery. */
export function GalleryItemModal({ open, onClose, item }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const isNew = !item;
  const [progress, setProgress] = useState(null);

  const divisions = useQuery({ queryKey: keys.admin.divisions, queryFn: adminApi.divisions, enabled: open });
  const products = useQuery({ queryKey: keys.admin.products, queryFn: adminApi.products, enabled: open });

  const { register, handleSubmit, control, reset, setValue, setError, clearErrors, formState } = useForm({ resolver: zodResolver(schema), defaultValues: EMPTY });
  const { errors } = formState;
  const [division, image] = useWatch({ control, name: ['division', 'image'] });

  useEffect(() => {
    if (!open) return;
    reset(item ? galleryFormValues(item) : EMPTY);
  }, [open, item, reset]);

  const upload = useMutation({
    mutationFn: (file) => assetApi.upload(file, 'gallery', setProgress),
    onSuccess: (asset) => {
      setValue('image', asset._id ?? asset.id, { shouldDirty: true });
      clearErrors('image');
      setProgress(null);
    },
    onError: (err) => {
      setProgress(null);
      toast.error('Upload failed', err.message);
    },
  });

  const save = useMutation({
    mutationFn: (values) => (isNew ? adminApi.createGalleryItem(toGalleryPayload(values)) : adminApi.updateGalleryItem(item._id, toGalleryPayload(values))),
    onSuccess: () => {
      toast.success(isNew ? 'Added to gallery' : 'Gallery item saved');
      queryClient.invalidateQueries({ queryKey: keys.admin.gallery });
      onClose();
    },
    onError: (err) => {
      Object.entries(err.fieldErrors ?? {}).forEach(([field, message]) => setError(field, { message }));
      toast.error('Not saved', err.message);
    },
  });

  const productOptions = (products.data ?? []).filter((p) => idOf(p.division) === division);
  const submit = handleSubmit((v) => save.mutate(v));

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={isNew ? 'Add gallery item' : 'Edit gallery item'}
      description="Real jobs build trust. Published items appear on the public gallery, filtered by division."
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={submit} loading={save.isPending} disabled={upload.isPending}>
            {isNew ? 'Add item' : 'Save changes'}
          </Button>
        </>
      }
    >
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={submit} noValidate>
        <div className="sm:col-span-2">
          {image ? (
            <div className="flex items-center gap-4 rounded-md border border-line bg-white p-3">
              <img src={assetUrl(image)} alt="" className="h-24 w-32 rounded-sm bg-sunken object-cover" />
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-medium">Photo attached</p>
                <p className="text-xs text-muted">PNG, JPG or WebP. Shown at 4:3 on the gallery.</p>
              </div>
              <Button size="sm" icon={RefreshCw} onClick={() => setValue('image', '', { shouldDirty: true })}>
                Replace
              </Button>
            </div>
          ) : (
            <FileDropzone
              accept=".png,.jpg,.jpeg,.webp"
              onFile={(file) => upload.mutate(file)}
              disabled={upload.isPending}
              title="Drop a product photo"
              hint="PNG, JPG or WebP"
              progress={progress}
            />
          )}
          {errors.image && <p className="mt-1.5 text-xs font-medium text-danger">{errors.image.message}</p>}
        </div>

        <Field label="Title" required className="sm:col-span-2" error={errors.title?.message}>
          {(p) => <Input {...p} {...register('title')} />}
        </Field>
        <Field label="Division" required error={errors.division?.message}>
          {(p) => (
            <Select {...p} {...register('division', { onChange: () => setValue('product', '') })}>
              <option value="">Choose…</option>
              {(divisions.data ?? []).map((d) => (
                <option key={d._id} value={d._id}>
                  {d.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Product" hint="Optional — links to the configurator" error={errors.product?.message}>
          {(p) => (
            <Select {...p} disabled={!division} {...register('product')}>
              <option value="">None</option>
              {productOptions.map((prod) => (
                <option key={prod._id} value={prod._id}>
                  {prod.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Client" error={errors.client?.message}>
          {(p) => <Input {...p} placeholder="e.g. Peak District Trail Series" {...register('client')} />}
        </Field>
        <Field label="Specs" hint="e.g. 150×120 mm · Tyvek · 600 units" error={errors.specs?.message}>
          {(p) => <Input {...p} {...register('specs')} />}
        </Field>
        <Field label="Description" className="sm:col-span-2" error={errors.description?.message}>
          {(p) => <Textarea {...p} rows={3} {...register('description')} />}
        </Field>
        <Field label="Sort order" error={errors.sortOrder?.message}>
          {(p) => <Input {...p} type="number" {...register('sortOrder', { valueAsNumber: true })} />}
        </Field>
        <div className="flex items-end justify-between gap-3 pb-2">
          <span className="text-[13px] font-medium text-ink-2">Published</span>
          <Controller control={control} name="isPublished" render={({ field }) => <Switch checked={field.value} onChange={field.onChange} label="Published" />} />
        </div>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}
