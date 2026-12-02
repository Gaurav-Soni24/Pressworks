import axios from 'axios';

/**
 * Central HTTP client. Auth rides on an httpOnly cookie (withCredentials), so
 * no token is ever stored in JavaScript. Every error is normalised to an
 * ApiError with a human message and field-level details.
 */
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? '/api',
  withCredentials: true,
  timeout: 60000,
});

export class ApiError extends Error {
  constructor(message, { status, errors = [] } = {}) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
  /** Maps server validation errors onto form fields: { 'configuration.widthMm': 'message' }. */
  get fieldErrors() {
    return Object.fromEntries(this.errors.filter((e) => e.field).map((e) => [e.field, e.message]));
  }
}

const listeners = new Set();
/** Lets the auth layer react to an expired session from anywhere. */
export const onUnauthorized = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isCancel(error)) throw error;
    const status = error.response?.status;
    const body = error.response?.data;
    if (status === 401 && !error.config?.url?.includes('/auth/')) listeners.forEach((fn) => fn());
    const message =
      body?.message ??
      (error.code === 'ECONNABORTED' ? 'The request timed out. Please try again.' : 'Network error — check your connection and try again.');
    throw new ApiError(message, { status, errors: body?.errors ?? [] });
  },
);

/** Unwraps the { success, data, meta } envelope. */
export const unwrap = (promise) => promise.then((res) => res.data.data);
export const unwrapPaged = (promise) => promise.then((res) => ({ items: res.data.data, meta: res.data.meta }));

/** Downloads a binary endpoint (invoice, production file) with the session cookie. */
export async function downloadFile(url, fallbackName) {
  const res = await api.get(url, { responseType: 'blob' });
  const disposition = res.headers['content-disposition'] ?? '';
  const name = decodeURIComponent(disposition.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i)?.[1] ?? fallbackName);
  const href = URL.createObjectURL(res.data);
  const link = Object.assign(document.createElement('a'), { href, download: name });
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

export const assetUrl = (id) => `${api.defaults.baseURL}/assets/${id}/file`;
export const proofPreviewUrl = (id) => `${api.defaults.baseURL}/proofs/${id}/preview`;
