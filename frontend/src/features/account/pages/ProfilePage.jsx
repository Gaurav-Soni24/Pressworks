import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { KeyRound, Save } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button, Checkbox, Field, Input, Panel, PanelHeader, useToast } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { date } from '@/lib/format';
import { authApi } from '@/services';
import { ProfileMeter } from '../components/ProfileMeter';

const profileSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name').max(80),
  company: z.string().trim().max(120),
  phone: z.string().trim().max(30).regex(/^[\d\s()+-]*$/, 'Use digits, spaces and + ( ) -'),
  marketingOptIn: z.boolean(),
  address: z.object({
    line1: z.string().trim().max(120),
    line2: z.string().trim().max(120),
    city: z.string().trim().max(80),
    postcode: z.string().trim().max(20),
    country: z.string().trim().max(80),
  }),
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password'),
    newPassword: z
      .string()
      .min(8, 'At least 8 characters')
      .regex(/[A-Za-z]/, 'Include at least one letter')
      .regex(/\d/, 'Include at least one number'),
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, { message: 'Passwords do not match', path: ['confirmPassword'] });

/** Applies server-side field errors (e.g. "address.city") to the form. */
function applyServerErrors(err, setError) {
  for (const e of err.errors ?? []) if (e.field) setError(e.field, { message: e.message });
}

function ProfileForm({ user }) {
  const toast = useToast();
  const { setUser } = useAuth();
  const form = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user.name ?? '',
      company: user.company ?? '',
      phone: user.phone ?? '',
      marketingOptIn: Boolean(user.marketingOptIn),
      address: {
        line1: user.address?.line1 ?? '',
        line2: user.address?.line2 ?? '',
        city: user.address?.city ?? '',
        postcode: user.address?.postcode ?? '',
        country: user.address?.country ?? '',
      },
    },
  });
  const { register, formState, handleSubmit, reset, setError } = form;
  const errors = formState.errors;

  const save = useMutation({
    mutationFn: authApi.updateProfile,
    onSuccess: (updated) => {
      setUser(updated);
      reset(form.getValues());
      toast.success('Profile saved');
    },
    onError: (err) => {
      applyServerErrors(err, setError);
      toast.error('Could not save profile', err.message);
    },
  });

  return (
    <Panel as="form" onSubmit={handleSubmit((values) => save.mutate(values))} noValidate>
      <PanelHeader title="Details" description="Used on invoices and for delivery." />
      <div className="grid gap-5 p-5 sm:grid-cols-2">
        <Field label="Full name" error={errors.name?.message} required>
          {(p) => <Input {...p} {...register('name')} autoComplete="name" />}
        </Field>
        <Field label="Email" hint="Contact support to change your sign-in email.">
          {(p) => <Input {...p} value={user.email} disabled readOnly />}
        </Field>
        <Field label="Company" hint="Shown on invoices" error={errors.company?.message}>
          {(p) => <Input {...p} {...register('company')} autoComplete="organization" />}
        </Field>
        <Field label="Phone" error={errors.phone?.message}>
          {(p) => <Input {...p} {...register('phone')} autoComplete="tel" inputMode="tel" />}
        </Field>
      </div>

      <div className="border-t border-line px-5 pt-5">
        <p className="eyebrow">Delivery address</p>
      </div>
      <div className="grid gap-5 p-5 sm:grid-cols-2">
        <Field label="Address line 1" error={errors.address?.line1?.message} className="sm:col-span-2">
          {(p) => <Input {...p} {...register('address.line1')} autoComplete="address-line1" />}
        </Field>
        <Field label="Address line 2" error={errors.address?.line2?.message} className="sm:col-span-2">
          {(p) => <Input {...p} {...register('address.line2')} autoComplete="address-line2" />}
        </Field>
        <Field label="Town / city" error={errors.address?.city?.message}>
          {(p) => <Input {...p} {...register('address.city')} autoComplete="address-level2" />}
        </Field>
        <Field label="Postcode" error={errors.address?.postcode?.message}>
          {(p) => <Input {...p} {...register('address.postcode')} autoComplete="postal-code" />}
        </Field>
        <Field label="Country" error={errors.address?.country?.message}>
          {(p) => <Input {...p} {...register('address.country')} autoComplete="country-name" />}
        </Field>
      </div>

      <div className="border-t border-line p-5">
        <Checkbox {...register('marketingOptIn')} label="Production tips and offers" description="Occasional emails. Order and proof notifications are always sent." />
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-line px-5 py-4">
        {formState.isDirty && (
          <Button variant="ghost" onClick={() => reset()} disabled={save.isPending}>
            Discard
          </Button>
        )}
        <Button type="submit" variant="primary" icon={Save} loading={save.isPending} disabled={!formState.isDirty}>
          Save changes
        </Button>
      </div>
    </Panel>
  );
}

function PasswordForm() {
  const toast = useToast();
  const form = useForm({ resolver: zodResolver(passwordSchema), defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' } });
  const { register, handleSubmit, formState, reset, setError } = form;
  const errors = formState.errors;

  const change = useMutation({
    mutationFn: ({ currentPassword, newPassword }) => authApi.changePassword({ currentPassword, newPassword }),
    onSuccess: () => {
      reset();
      toast.success('Password changed', 'Other sessions have been signed out.');
    },
    onError: (err) => {
      if (err.status === 400) setError('currentPassword', { message: err.message });
      else applyServerErrors(err, setError);
      toast.error('Could not change password', err.message);
    },
  });

  return (
    <Panel as="form" onSubmit={handleSubmit((values) => change.mutate(values))} noValidate>
      <PanelHeader title="Password" description="At least 8 characters, with a letter and a number." />
      <div className="space-y-4 p-5">
        <Field label="Current password" error={errors.currentPassword?.message}>
          {(p) => <Input {...p} type="password" {...register('currentPassword')} autoComplete="current-password" />}
        </Field>
        <Field label="New password" error={errors.newPassword?.message}>
          {(p) => <Input {...p} type="password" {...register('newPassword')} autoComplete="new-password" />}
        </Field>
        <Field label="Confirm new password" error={errors.confirmPassword?.message}>
          {(p) => <Input {...p} type="password" {...register('confirmPassword')} autoComplete="new-password" />}
        </Field>
      </div>
      <div className="flex justify-end border-t border-line px-5 py-4">
        <Button type="submit" icon={KeyRound} loading={change.isPending}>
          Update password
        </Button>
      </div>
    </Panel>
  );
}

export default function ProfilePage() {
  const { user } = useAuth();
  return (
    <>
      <PageHeader title="Profile & settings" description="Manage your details, delivery address and password." />
      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ProfileForm user={user} />
        </div>
        <div className="space-y-6">
          <Panel className="p-5">
            <ProfileMeter value={user.profileCompleteness ?? 0} />
            <dl className="mt-5 space-y-2 border-t border-line pt-4 text-[13px]">
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Account type</dt>
                <dd className="font-medium capitalize">{user.role}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Member since</dt>
                <dd className="font-medium">{date(user.createdAt)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Last sign-in</dt>
                <dd className="font-medium">{date(user.lastLoginAt)}</dd>
              </div>
            </dl>
          </Panel>
          <PasswordForm />
        </div>
      </div>
    </>
  );
}
