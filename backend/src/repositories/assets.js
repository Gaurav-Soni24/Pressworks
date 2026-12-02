import { many, one } from '../db/index.js';
import { toAsset } from '../db/mappers.js';

export async function create(a) {
  return toAsset(
    await one(
      `insert into assets (owner_id, kind, original_name, mime_type, extension, size_bytes, storage_key,
                           width_px, height_px, is_public, csv_columns, csv_row_count)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) returning *`,
      [
        a.owner ?? null,
        a.kind,
        a.originalName,
        a.mimeType,
        a.extension,
        a.size,
        a.key,
        a.widthPx ?? null,
        a.heightPx ?? null,
        a.isPublic ?? false,
        a.csv?.columns ?? null,
        a.csv?.rowCount ?? null,
      ],
    ),
  );
}

export const findById = async (id) => toAsset(await one('select * from assets where id = $1', [id]));

export async function findByIds(ids) {
  if (!ids.length) return [];
  return (await many('select * from assets where id = any($1::uuid[])', [ids])).map(toAsset);
}
