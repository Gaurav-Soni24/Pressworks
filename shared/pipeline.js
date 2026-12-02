/**
 * Production pipeline: QUOTE → ORDER → ARTWORK → PROOF → PRODUCTION → COMPLETED.
 * Transitions are enforced on the server; the client only renders them.
 */

export const STAGES = ['quote', 'order', 'artwork', 'proof', 'production', 'completed'];

export const STAGE_LABELS = {
  quote: 'Quote',
  order: 'Order',
  artwork: 'Artwork',
  proof: 'Proof',
  production: 'Production',
  completed: 'Completed',
};

export const STAGE_DESCRIPTIONS = {
  quote: 'Configured and priced, awaiting payment',
  order: 'Paid and received',
  artwork: 'Artwork being prepared or revised',
  proof: 'Proof issued to the customer',
  production: 'On the production floor',
  completed: 'Dispatched and archived',
};

/** Manual moves an administrator may make. Payment (quote → order) is system-only. */
export const ADMIN_TRANSITIONS = {
  quote: [],
  order: ['artwork'],
  artwork: [],
  proof: ['artwork', 'production'],
  production: ['completed'],
  completed: [],
};

export const PROOF_STATUSES = ['pending', 'approved', 'changes_requested', 'superseded'];

export const stageIndex = (stage) => STAGES.indexOf(stage);
