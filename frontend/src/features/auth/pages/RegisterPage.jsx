import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { Alert, Button, Field, Input } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { AuthCard } from '../components/AuthCard';
import { landingFor, safeNext } from '../lib';

// Mirrors the server's rules so errors show before the round trip; the server still decides.
const schema = z.object({
  name: z.string().trim().min(2, 'Enter your name').max(80),
  company: z.string().trim().max(120).optional(),
  email: z.email('Enter a valid email').max(160),
  password: z
    .string()
    .min(8, 'At least 8 characters')
    .max(128)
    .regex(/[A-Za-z]/, 'Include at least one letter')
    .regex(/\d/, 'Include at least one number'),
});

export default function RegisterPage() {
  const { register: createAccount } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const [error, setError] = useState(null);
  const {
    register,
    handleSubmit,
    setError: setFieldError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { name: '', company: '', email: '', password: '' } });

  const onSubmit = async ({ company, ...values }) => {
    setError(null);
    try {
      const user = await createAccount({ ...values, company: company || undefined });
      navigate(landingFor(user, next), { replace: true });
    } catch (err) {
      const fields = Object.entries(err.fieldErrors ?? {});
      if (fields.length) fields.forEach(([field, message]) => setFieldError(field, { message }));
      else setError(err.message);
    }
  };

  return (
    <AuthCard
      title="Create your account"
      description="Save designs, approve proofs and reorder in one click."
      footer={
        <>
          Already have an account?{' '}
          <Link to={`/login${next ? `?next=${encodeURIComponent(next)}` : ''}`} className="inline-block py-2 font-medium text-ink underline-offset-4 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {error && <Alert tone="danger">{error}</Alert>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" required error={errors.name?.message}>
            {(p) => <Input {...p} autoComplete="name" autoFocus {...register('name')} />}
          </Field>
          <Field label="Company" hint="Optional" error={errors.company?.message}>
            {(p) => <Input {...p} autoComplete="organization" {...register('company')} />}
          </Field>
        </div>
        <Field label="Email" required error={errors.email?.message}>
          {(p) => <Input {...p} type="email" autoComplete="email" {...register('email')} />}
        </Field>
        <Field label="Password" required hint="8+ characters with a letter and a number." error={errors.password?.message}>
          {(p) => <Input {...p} type="password" autoComplete="new-password" {...register('password')} />}
        </Field>
        <Button type="submit" variant="primary" size="lg" loading={isSubmitting} className="w-full justify-center">
          Create account
        </Button>
      </form>
    </AuthCard>
  );
}
