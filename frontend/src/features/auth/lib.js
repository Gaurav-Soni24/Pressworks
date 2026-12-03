/**
 * Only same-site relative paths are honoured for ?next= so a crafted link
 * can't bounce a freshly signed-in user to another origin.
 */
export function safeNext(next) {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return null;
  return next;
}

export const homeFor = (user) => (user.role === 'admin' ? '/admin' : '/account');

/** Resolves post-auth destination, ignoring ?next= routes that belong to the other role. */
export function landingFor(user, nextParam) {
  const next = safeNext(nextParam);
  if (!next) return homeFor(user);
  if (user.role === 'admin' && next.startsWith('/account')) return homeFor(user);
  if (user.role !== 'admin' && next.startsWith('/admin')) return homeFor(user);
  return next;
}
