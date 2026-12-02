import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button, Field, Input, Modal, Switch, Textarea, useToast } from '@/components/ui';
import { keys } from '@/lib/queryClient';
import { adminApi } from '@/services';
import { slugify } from '../lib/productForm';

const schema = z.object({
  key: z.string().trim().min(2, 'At least 2 characters').max(40).regex(/^[a-z0-9-]+$/, 'Lowercase letters, numbers and dashes'),
  name: z.string().trim().min(2, 'Enter a name').max(60),
  tagline: z.string().trim().max(140),
  description: z.string().trim().max(600),
  sortOrder: z.number({ error: 'Enter a number' }).int(),
  isActive: z.boolean(),
});

const EMPTY = { key: '', name: '', tagline: '', description: '', sortOrder: 0, isActive: true };

/** Create or edit a product division. New divisions appear in the storefront hub immediately. */
export function DivisionModal({ open, onClose, division }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const isNew = !division;
  const { register, handleSubmit, reset, control, setValue, setError, formState } = useForm({ resolver: zodResolver(schema), defaultValues: EMPTY });
  const { errors } = formState;

  useEffect(() => {
    if (open) reset(division ? { ...EMPTY, ...division, tagline: division.tagline ?? '', description: division.description ?? '' } : EMPTY);
  }, [open, division, reset]);

  const save = useMutation({
    mutationFn: (values) => (isNew ? adminApi.createDivision(values) : adminApi.updateDivision(division._id, values)),
    onSuccess: () => {
      toast.success(isNew ? 'Division created' : 'Division updated');
      queryClient.invalidateQueries({ queryKey: keys.admin.divisions });
      queryClient.invalidateQueries({ queryKey: keys.divisions });
      onClose();
    },
    onError: (err) => {
      Object.entries(err.fieldErrors ?? {}).forEach(([field, message]) => setError(field, { message }));
      toast.error('Not saved', err.message);
    },
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isNew ? 'New division' : `Edit ${division.name}`}
      description="Divisions group products in the storefront hub, gallery and reports."
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={handleSubmit((v) => save.mutate(v))} loading={save.isPending}>
            {isNew ? 'Create division' : 'Save changes'}
          </Button>
        </>
      }
    >
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={handleSubmit((v) => save.mutate(v))}>
        <Field label="Name" required error={errors.name?.message}>
          {(p) => (
            <Input
              {...p}
              {...register('name', {
                onChange: (e) => isNew && !formState.dirtyFields.key && setValue('key', slugify(e.target.value)),
              })}
            />
          )}
        </Field>
        <Field label="Key" required hint="Used in URLs, e.g. /shop/race-numbers" error={errors.key?.message}>
          {(p) => <Input {...p} {...register('key')} className="font-mono" />}
        </Field>
        <Field label="Tagline" className="sm:col-span-2" error={errors.tagline?.message}>
          {(p) => <Input {...p} {...register('tagline')} />}
        </Field>
        <Field label="Description" className="sm:col-span-2" error={errors.description?.message}>
          {(p) => <Textarea {...p} rows={3} {...register('description')} />}
        </Field>
        <Field label="Sort order" error={errors.sortOrder?.message}>
          {(p) => <Input {...p} type="number" {...register('sortOrder', { valueAsNumber: true })} />}
        </Field>
        <div className="flex items-end justify-between gap-3 pb-2">
          <span className="text-[13px] font-medium text-ink-2">Visible in storefront</span>
          <Controller control={control} name="isActive" render={({ field }) => <Switch checked={field.value} onChange={field.onChange} label="Visible in storefront" />} />
        </div>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}
