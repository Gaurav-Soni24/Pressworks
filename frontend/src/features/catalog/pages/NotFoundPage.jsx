import { Link } from 'react-router-dom';
import { Button } from '@/components/ui';

export default function NotFoundPage() {
  return (
    <div className="container-page grid min-h-[60dvh] place-items-center py-16 text-center">
      <div>
        <p className="num font-mono text-sm text-accent">404 · off the press</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">We couldn't find that page</h1>
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted">The link may be out of date, or the page has moved.</p>
        <div className="mt-6 flex justify-center gap-2">
          <Button as={Link} to="/" variant="dark">
            Back home
          </Button>
          <Button as={Link} to="/shop" variant="secondary">
            Browse products
          </Button>
        </div>
      </div>
    </div>
  );
}
