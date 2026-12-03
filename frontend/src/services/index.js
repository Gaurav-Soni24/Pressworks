import { api, downloadFile, unwrap, unwrapPaged } from '@/lib/api';

/* All HTTP calls live here; components never build URLs themselves. */

export const authApi = {
  me: () => unwrap(api.get('/auth/me')).then((d) => d.user),
  login: (body) => unwrap(api.post('/auth/login', body)).then((d) => d.user),
  register: (body) => unwrap(api.post('/auth/register', body)).then((d) => d.user),
  supabaseExchange: (body) => unwrap(api.post('/auth/supabase-exchange', body)).then((d) => d.user),
  logout: () => unwrap(api.post('/auth/logout')),
  updateProfile: (body) => unwrap(api.patch('/auth/me', body)).then((d) => d.user),
  changePassword: (body) => unwrap(api.patch('/auth/me/password', body)),
};

export const catalogApi = {
  divisions: () => unwrap(api.get('/divisions')),
  products: (params) => unwrap(api.get('/products', { params })),
  product: (slug) => unwrap(api.get(`/products/${slug}`)),
  quote: (body) => unwrap(api.post('/pricing/quote', body)),
  gallery: (division) => unwrap(api.get('/gallery', { params: { division } })),
  paymentConfig: () => unwrap(api.get('/payments/config')),
};

export const assetApi = {
  upload: (file, kind, onProgress) => {
    const form = new FormData();
    form.append('file', file);
    return unwrap(
      api.post('/assets', form, {
        params: { kind },
        onUploadProgress: (e) => onProgress?.(e.total ? Math.round((e.loaded / e.total) * 100) : 0),
      }),
    );
  },
};

export const designApi = {
  list: (params) => unwrapPaged(api.get('/designs', { params })),
  get: (id) => unwrap(api.get(`/designs/${id}`)),
  create: (body) => unwrap(api.post('/designs', body)),
  update: (id, body) => unwrap(api.patch(`/designs/${id}`, body)),
  remove: (id) => unwrap(api.delete(`/designs/${id}`)),
  order: (id, body = {}) => unwrap(api.post(`/designs/${id}/order`, body)),
};

export const orderApi = {
  dashboard: () => unwrap(api.get('/dashboard')),
  list: (params) => unwrapPaged(api.get('/orders', { params })),
  get: (id) => unwrap(api.get(`/orders/${id}`)),
  create: (body) => unwrap(api.post('/orders', body)),
  remove: (id) => unwrap(api.delete(`/orders/${id}`)),
  reorder: (id) => unwrap(api.post(`/orders/${id}/reorder`)),
  checkout: (id) => unwrap(api.post(`/orders/${id}/checkout`)),
  payDemo: (id) => unwrap(api.post(`/orders/${id}/pay/demo`)),
  confirmStripe: (id, sessionId) => unwrap(api.post(`/orders/${id}/pay/confirm`, { sessionId })),
  invoice: (id, orderNumber) => downloadFile(`/orders/${id}/invoice`, `invoice-${orderNumber}.pdf`),
  proofs: (id) => unwrap(api.get(`/orders/${id}/proofs`)),
  revise: (id, body) => unwrap(api.post(`/orders/${id}/proofs`, body)),
  approveProof: (proofId) => unwrap(api.post(`/proofs/${proofId}/approve`)),
  requestChanges: (proofId, message) => unwrap(api.post(`/proofs/${proofId}/request-changes`, { message })),
  proofFile: (proofId, version) => downloadFile(`/proofs/${proofId}/file`, `proof-v${version}`),
};

export const adminApi = {
  jobs: (params) => unwrapPaged(api.get('/admin/jobs', { params })),
  advance: (id, body) => unwrap(api.post(`/admin/jobs/${id}/advance`, body)),
  issueProof: (id, body) => unwrap(api.post(`/admin/jobs/${id}/proofs`, body)),
  regenerate: (id) => unwrap(api.post(`/admin/jobs/${id}/files/regenerate`)),
  downloadJobFile: (id, file) => downloadFile(`/admin/jobs/${id}/files/${file._id}`, file.filename),
  xeroPreview: (id) => unwrap(api.get(`/admin/jobs/${id}/xero`)),
  users: (params) => unwrapPaged(api.get('/admin/users', { params })),
  updateUser: (id, body) => unwrap(api.patch(`/admin/users/${id}`, body)),
  reports: (params) => unwrap(api.get('/admin/reports', { params })),
  exportXero: (params) => downloadFile(`/admin/exports/xero.csv?${new URLSearchParams(params)}`, 'xero-export.csv'),
  divisions: () => unwrap(api.get('/admin/divisions')),
  createDivision: (body) => unwrap(api.post('/admin/divisions', body)),
  updateDivision: (id, body) => unwrap(api.put(`/admin/divisions/${id}`, body)),
  products: () => unwrap(api.get('/admin/products')),
  product: (id) => unwrap(api.get(`/admin/products/${id}`)),
  createProduct: (body) => unwrap(api.post('/admin/products', body)),
  updateProduct: (id, body) => unwrap(api.put(`/admin/products/${id}`, body)),
  archiveProduct: (id) => unwrap(api.delete(`/admin/products/${id}`)),
  createTemplate: (body) => unwrap(api.post('/admin/templates', body)),
  updateTemplate: (id, body) => unwrap(api.put(`/admin/templates/${id}`, body)),
  deleteTemplate: (id) => unwrap(api.delete(`/admin/templates/${id}`)),
  gallery: () => unwrap(api.get('/admin/gallery')),
  createGalleryItem: (body) => unwrap(api.post('/admin/gallery', body)),
  updateGalleryItem: (id, body) => unwrap(api.put(`/admin/gallery/${id}`, body)),
  deleteGalleryItem: (id) => unwrap(api.delete(`/admin/gallery/${id}`)),
};
