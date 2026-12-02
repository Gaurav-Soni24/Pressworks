import { describe, expect, it } from 'vitest';
import { homeFor, safeNext } from '@/features/auth/lib';

describe('post-login redirect', () => {
  it('accepts same-site relative paths', () => {
    expect(safeNext('/account/orders?page=2')).toBe('/account/orders?page=2');
  });
  it.each(['https://evil.test', '//evil.test', '/\\evil.test', 'javascript:alert(1)', '', null])('rejects %s', (value) => {
    expect(safeNext(value)).toBeNull();
  });
  it('routes by server-assigned role', () => {
    expect(homeFor({ role: 'admin' })).toBe('/admin');
    expect(homeFor({ role: 'customer' })).toBe('/account');
  });
});
