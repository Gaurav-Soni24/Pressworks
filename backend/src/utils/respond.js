/** Every successful response shares one envelope: { success, message, data, meta? }. */
export function ok(res, data = null, message = 'OK', meta) {
  return res.status(200).json({ success: true, message, data, ...(meta && { meta }) });
}

export function created(res, data, message = 'Created') {
  return res.status(201).json({ success: true, message, data });
}
