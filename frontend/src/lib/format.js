import { formatMoney } from '@pressworks/shared';

export const money = (minor, currency = 'GBP') => formatMoney(minor ?? 0, currency);

export const date = (value) =>
  value ? new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value)) : '—';

export const dateTime = (value) =>
  value
    ? new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(value))
    : '—';

export const relative = (value) => {
  if (!value) return '—';
  const diff = (new Date(value).getTime() - Date.now()) / 1000;
  const units = [
    ['year', 31536000],
    ['month', 2592000],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
  ];
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  for (const [unit, secs] of units) if (Math.abs(diff) >= secs) return rtf.format(Math.round(diff / secs), unit);
  return 'just now';
};

export const bytes = (n) => {
  if (!n && n !== 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB'];
  let i = 0;
  let v = n;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i += 1;
  }
  return `${v.toFixed(v < 10 && i ? 1 : 0)} ${units[i]}`;
};

export const number = (n) => new Intl.NumberFormat('en-GB').format(n ?? 0);

export const dims = (cfg) => `${round(cfg.widthMm)} × ${round(cfg.heightMm)} mm`;
const round = (n) => Math.round(n * 10) / 10;
