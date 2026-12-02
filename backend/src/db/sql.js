/**
 * Builds the column list / placeholders for INSERT and the SET clause for
 * UPDATE from a camelCase object and a whitelist mapping camelCase keys to
 * columns. Only whitelisted keys ever reach SQL, and every value is a bound
 * parameter — never string-interpolated.
 *
 *   columns: { name: 'name', groupName: 'group_name', elements: { col: 'elements', json: true } }
 */
const resolve = (spec) => (typeof spec === 'string' ? { col: spec, json: false } : spec);

function entries(data, columns) {
  return Object.entries(data)
    .filter(([key, value]) => columns[key] !== undefined && value !== undefined)
    .map(([key, value]) => {
      const { col, json } = resolve(columns[key]);
      return [col, json && value !== null ? JSON.stringify(value) : value];
    });
}

export function insertParts(data, columns) {
  const list = entries(data, columns);
  return {
    columns: list.map(([c]) => c).join(', '),
    placeholders: list.map((_, i) => `$${i + 1}`).join(', '),
    values: list.map(([, v]) => v),
  };
}

/** Returns { clause: 'a = $2, b = $3', values } — `offset` is the number of params already used. */
export function setParts(data, columns, offset = 0) {
  const list = entries(data, columns);
  return {
    clause: list.map(([c], i) => `${c} = $${i + 1 + offset}`).join(', '),
    values: list.map(([, v]) => v),
    empty: list.length === 0,
  };
}

/** Escapes LIKE wildcards in user input. */
export const likePattern = (value) => `%${String(value).replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
