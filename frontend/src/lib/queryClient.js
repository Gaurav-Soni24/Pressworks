import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      // Don't retry client errors (401/403/404/422) — they won't fix themselves.
      retry: (count, error) => (error?.status && error.status < 500 ? false : count < 2),
    },
  },
});

/** Query keys in one place so invalidation stays consistent. */
export const keys = {
  me: ['me'],
  divisions: ['divisions'],
  products: (filters = {}) => ['products', filters],
  product: (slug) => ['product', slug],
  gallery: (division) => ['gallery', division ?? 'all'],
  dashboard: ['dashboard'],
  orders: (filters = {}) => ['orders', filters],
  order: (id) => ['order', id],
  proofs: (orderId) => ['proofs', orderId],
  designs: (filters = {}) => ['designs', filters],
  design: (id) => ['design', id],
  paymentConfig: ['payment-config'],
  admin: {
    jobs: (filters = {}) => ['admin', 'jobs', filters],
    users: (filters = {}) => ['admin', 'users', filters],
    reports: (range = {}) => ['admin', 'reports', range],
    products: ['admin', 'products'],
    product: (id) => ['admin', 'product', id],
    divisions: ['admin', 'divisions'],
    gallery: ['admin', 'gallery'],
  },
};
