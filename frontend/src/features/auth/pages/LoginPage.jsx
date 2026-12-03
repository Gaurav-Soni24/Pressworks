import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { Alert, Button, Field, Input } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { isSupabaseAuthEnabled, supabase } from '@/lib/supabase';
import { AuthCard } from '../components/AuthCard';
import { landingFor, safeNext } from '../lib';

const schema = z.object({
  email: z.email('Enter a valid email'),
  password: z.string().min(1, 'Enter your password'),
});

const DEMO = [
  { label: 'Customer', email: 'demo@pressworks.dev', password: 'Demo@12345' },
  { label: 'Admin', email: 'admin@pressworks.dev', password: 'Admin@12345' },
];

export default function LoginPage() {
  const { login, loginWithSupabase } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const [error, setError] = useState(null);
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } });

  const onSubmit = async (values) => {
    setError(null);
    try {
      const user = await login(values);
      navigate(landingFor(user, next), { replace: true });
    } catch (err) {
      if (err.status === 401 && isSupabaseAuthEnabled) {
        const { data, error: sbError } = await supabase.auth.signInWithPassword({
          email: values.email,
          password: values.password,
        });
        if (!sbError && data.session?.access_token) {
          try {
            const user = await loginWithSupabase({ accessToken: data.session.access_token, password: values.password });
            navigate(landingFor(user, next), { replace: true });
            return;
          } catch (exchangeErr) {
            setError(exchangeErr.message);
            return;
          }
        }
        if (sbError?.message?.toLowerCase().includes('email not confirmed')) {
          setError('Please click the confirmation link in your email before signing in.');
          return;
        }
      }
      setError(err.status === 429 ? 'Too many attempts. Please wait a few minutes and try again.' : err.message);
    }
  };

  return (
    <AuthCard
      title="Welcome back"
      description="Sign in to track proofs, reorder past jobs and download invoices."
      footer={
        <>
          New to Pressworks?{' '}
          <Link to={`/register${next ? `?next=${encodeURIComponent(next)}` : ''}`} className="inline-block py-2 font-medium text-ink underline-offset-4 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {error && <Alert tone="danger">{error}</Alert>}
        <Field label="Email" error={errors.email?.message}>
          {(p) => <Input {...p} type="email" autoComplete="email" autoFocus {...register('email')} />}
        </Field>
        <Field label="Password" error={errors.password?.message}>
          {(p) => <Input {...p} type="password" autoComplete="current-password" {...register('password')} />}
        </Field>
        <Button type="submit" variant="dark" size="lg" loading={isSubmitting} className="w-full justify-center">
          Sign in
        </Button>
      </form>

      <div className="mt-6 rounded-md border border-dashed border-line-strong p-4">
        <p className="eyebrow">Demo accounts</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {DEMO.map((acc) => (
            <Button
              key={acc.label}
              size="sm"
              variant="secondary"
              onClick={() => {
                setValue('email', acc.email, { shouldValidate: true });
                setValue('password', acc.password, { shouldValidate: true });
              }}
            >
              Fill {acc.label.toLowerCase()} login
            </Button>
          ))}
        </div>
      </div>
    </AuthCard>
  );
}
