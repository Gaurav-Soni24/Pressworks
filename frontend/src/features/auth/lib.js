/**
 * Only same-site relative paths are honoured for ?next= so a crafted link
 * can't bounce a freshly signed-in user to another origin.
 */
export function safeNext(next) {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return null;
  return next;
}

export const homeFor = (user) => (user.role === 'admin' ? '/admin' : '/account');
