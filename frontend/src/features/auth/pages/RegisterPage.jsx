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
  const { register: createAccount, loginWithSupabase } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [pendingOtp, setPendingOtp] = useState(null);
  const [otp, setOtp] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);

  const {
    register,
    handleSubmit,
    setError: setFieldError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { name: '', company: '', email: '', password: '' } });

  const onSubmit = async ({ company, ...values }) => {
    setError(null);
    setNotice(null);

    if (isSupabaseAuthEnabled) {
      const { data, error: sbError } = await supabase.auth.signUp({
        email: values.email,
        password: values.password,
        options: { data: { name: values.name, company: company || undefined } },
      });
      if (sbError) {
        setError(sbError.message);
        return;
      }
      if (data.session?.access_token) {
        try {
          const user = await loginWithSupabase({ accessToken: data.session.access_token, password: values.password });
          navigate(landingFor(user, next), { replace: true });
        } catch (err) {
          setError(err.message);
        }
        return;
      }
      setPendingOtp({ email: values.email, password: values.password });
      setOtp('');
      setNotice(`We sent a 6-digit verification code to ${values.email}.`);
      return;
    }

    try {
      const user = await createAccount({ ...values, company: company || undefined });
      navigate(landingFor(user, next), { replace: true });
    } catch (err) {
      const fields = Object.entries(err.fieldErrors ?? {});
      if (fields.length) fields.forEach(([field, message]) => setFieldError(field, { message }));
      else setError(err.message);
    }
  };

  const onVerifyOtp = async (e) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const token = otp.trim();
    if (!/^\d{6}$/.test(token)) {
      setError('Enter the 6-digit verification code from your email.');
      return;
    }
    setVerifying(true);
    try {
      const { data, error: sbError } = await supabase.auth.verifyOtp({
        email: pendingOtp.email,
        token,
        type: 'signup',
      });
      if (sbError) {
        setError(sbError.message);
        return;
      }
      if (!data.session?.access_token) {
        setError('Verification succeeded, but no session was returned. Try signing in.');
        return;
      }
      const user = await loginWithSupabase({ accessToken: data.session.access_token, password: pendingOtp.password });
      navigate(landingFor(user, next), { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setVerifying(false);
    }
  };

  const onResend = async () => {
    setError(null);
    setNotice(null);
    setResending(true);
    try {
      const { error: sbError } = await supabase.auth.resend({ type: 'signup', email: pendingOtp.email });
      if (sbError) setError(sbError.message);
      else setNotice(`A new 6-digit code was sent to ${pendingOtp.email}.`);
    } finally {
      setResending(false);
    }
  };

  if (pendingOtp) {
    return (
      <AuthCard
        title="Verify your email"
        description={`Enter the 6-digit code sent to ${pendingOtp.email} to activate your account.`}
        footer={
          <button
            type="button"
            onClick={() => {
              setPendingOtp(null);
              setError(null);
              setNotice(null);
            }}
            className="inline-block py-2 font-medium text-ink underline-offset-4 hover:underline"
          >
            Use a different email
          </button>
        }
      >
        <form onSubmit={onVerifyOtp} noValidate className="space-y-4">
          {error && <Alert tone="danger">{error}</Alert>}
          {notice && <Alert tone="success">{notice}</Alert>}
          <Field label="6-digit verification code" required>
            {(p) => (
              <Input
                {...p}
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="123456"
                autoFocus
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="font-mono tracking-[0.25em]"
              />
            )}
          </Field>
          <Button type="submit" variant="primary" size="lg" loading={verifying} className="w-full justify-center">
            Verify &amp; continue
          </Button>
          <Button type="button" variant="ghost" size="sm" loading={resending} onClick={onResend} className="w-full justify-center">
            Resend code
          </Button>
        </form>
      </AuthCard>
    );
  }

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
