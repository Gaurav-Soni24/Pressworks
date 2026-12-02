/**
 * Parameter-driven product configuration. One product models every size,
 * material, orientation and quantity — no SKU per dimension.
 */

export const orientationOf = (widthMm, heightMm) =>
  widthMm === heightMm ? 'square' : widthMm > heightMm ? 'landscape' : 'portrait';

const capitalise = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** Returns a list of human-readable problems; an empty list means the configuration is valid. */
export function validateConfiguration(product, config) {
  const errors = [];
  const { sizing, materials = [], quantity: qtyRules } = product;
  const { widthMm, heightMm, materialKey, quantity } = config;

  for (const [label, value] of [
    ['Width', widthMm],
    ['Height', heightMm],
  ]) {
    if (!Number.isFinite(value)) errors.push(`${label} is required`);
    else if (value < sizing.minMm || value > sizing.maxMm)
      errors.push(`${label} must be between ${sizing.minMm} and ${sizing.maxMm} mm`);
  }

  const orientation = orientationOf(widthMm, heightMm);
  if (orientation !== 'square' && !sizing.orientations.includes(orientation))
    errors.push(`${capitalise(orientation)} orientation is not available for this product`);

  if (!materials.some((m) => m.key === materialKey)) errors.push('Choose a valid material');

  if (!Number.isInteger(quantity)) errors.push('Quantity must be a whole number');
  else if (quantity < qtyRules.min || quantity > qtyRules.max)
    errors.push(`Quantity must be between ${qtyRules.min} and ${qtyRules.max}`);

  return errors;
}
