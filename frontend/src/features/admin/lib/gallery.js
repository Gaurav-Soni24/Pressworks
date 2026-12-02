/** Shared shape helpers for gallery items (API populates refs; writes send ids). */
export const idOf = (ref) => (ref && typeof ref === 'object' ? ref._id : ref) ?? '';

export function toGalleryPayload(values) {
  const optional = (s) => (s?.trim() ? s.trim() : undefined);
  return {
    division: values.division,
    product: values.product || undefined,
    title: values.title.trim(),
    client: optional(values.client),
    description: optional(values.description),
    specs: optional(values.specs),
    image: values.image,
    isPublished: values.isPublished,
    sortOrder: values.sortOrder,
  };
}

/** Form values for an existing item, optionally overriding fields. */
export const galleryFormValues = (item, overrides = {}) => ({
  division: idOf(item.division),
  product: idOf(item.product),
  title: item.title,
  client: item.client ?? '',
  description: item.description ?? '',
  specs: item.specs ?? '',
  image: idOf(item.image),
  isPublished: item.isPublished,
  sortOrder: item.sortOrder ?? 0,
  ...overrides,
});
