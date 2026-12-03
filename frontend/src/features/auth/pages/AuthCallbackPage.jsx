import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Alert, Button, PageSpinner } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/lib/supabase';
import { AuthCard } from '../components/AuthCard';
import { landingFor } from '../lib';

export default function AuthCallbackPage() {
  const { loginWithSupabase } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;

    async function completeAuth() {
      if (!supabase) {
        if (active) setError('Supabase Auth is not configured.');
        return;
      }

      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
      const hashError = hashParams.get('error_description') || hashParams.get('error');
      if (hashError) {
        if (active) setError(hashError);
        return;
      }

      let accessToken = hashParams.get('access_token');
      if (!accessToken) {
        const { data, error: sessionErr } = await supabase.auth.getSession();
        if (sessionErr) {
          if (active) setError(sessionErr.message);
          return;
        }
        accessToken = data.session?.access_token ?? null;
      }

      if (!accessToken) {
        if (active) setError('No verification session found. Please sign in or request a new link.');
        return;
      }

      try {
        const user = await loginWithSupabase({ accessToken });
        if (active) navigate(landingFor(user), { replace: true });
      } catch (err) {
        if (active) setError(err.message);
      }
    }

    completeAuth();
    return () => {
      active = false;
    };
  }, [loginWithSupabase, navigate]);

  if (!error) return <PageSpinner />;

  return (
    <AuthCard title="Verification failed" description="We could not complete your email verification.">
      <div className="space-y-4">
        <Alert tone="danger">{error}</Alert>
        <Button as={Link} to="/login" variant="primary" size="lg" className="w-full justify-center">
          Go to sign in
        </Button>
      </div>
    </AuthCard>
  );
}
