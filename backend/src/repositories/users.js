import { many, one } from '../db/index.js';
import { toUser } from '../db/mappers.js';
import { likePattern, setParts } from '../db/sql.js';

const PROFILE_COLUMNS = {
  name: 'name',
  company: 'company',
  phone: 'phone',
  address: { col: 'address', json: true },
  marketingOptIn: 'marketing_opt_in',
  role: 'role',
  isActive: 'is_active',
};

export const findById = async (id) => toUser(await one('select * from users where id = $1', [id]));

export const findByEmail = async (email) => toUser(await one('select * from users where email = $1', [email.toLowerCase()]));

/** Includes the (non-enumerable) password hash — for credential checks only. */
export const findByEmailWithHash = async (email) =>
  toUser(await one('select * from users where email = $1', [email.toLowerCase()]), { withHash: true });

export const findByIdWithHash = async (id) => toUser(await one('select * from users where id = $1', [id]), { withHash: true });

export const emailExists = async (email) => Boolean(await one('select 1 from users where email = $1', [email.toLowerCase()]));

export async function create({ name, email, passwordHash, role, company, phone, address }) {
  return toUser(
    await one(
      `insert into users (name, email, password_hash, role, company, phone, address)
       values ($1, $2, $3, $4, $5, $6, $7) returning *`,
      [name, email.toLowerCase(), passwordHash, role, company ?? null, phone ?? null, JSON.stringify(address ?? {})],
    ),
  );
}

export async function update(id, patch) {
  const { clause, values, empty } = setParts(patch, PROFILE_COLUMNS, 1);
  if (empty) return findById(id);
  return toUser(await one(`update users set ${clause} where id = $1 returning *`, [id, ...values]));
}

export const touchLogin = (id) => one('update users set last_login_at = now() where id = $1 returning id', [id]);

export async function setPassword(id, passwordHash) {
  return toUser(
    await one('update users set password_hash = $2, password_changed_at = now() where id = $1 returning *', [id, passwordHash]),
  );
}

/** Admin user search with lifetime order stats in the same query. */
export async function search({ limit, skip }, { search, role, status }) {
  const where = [];
  const params = [];
  if (role) where.push(`u.role = $${params.push(role)}`);
  if (status) where.push(`u.is_active = $${params.push(status === 'active')}`);
  if (search) {
    const p = `$${params.push(likePattern(search))}`;
    where.push(`(u.name ilike ${p} or u.email ilike ${p} or u.company ilike ${p})`);
  }
  const filter = where.length ? `where ${where.join(' and ')}` : '';
  const [rows, count] = await Promise.all([
    many(
      `select u.*, coalesce(s.orders, 0)::int as stat_orders, coalesce(s.spend, 0)::int as stat_spend
         from users u
         left join (
           select customer_id, count(*) as orders, sum(total) as spend
             from orders where payment_status = 'paid' group by customer_id
         ) s on s.customer_id = u.id
         ${filter}
        order by u.created_at desc
        limit $${params.length + 1} offset $${params.length + 2}`,
      [...params, limit, skip],
    ),
    one(`select count(*)::int as c from users u ${filter}`, params),
  ]);
  return { items: rows.map((r) => ({ ...toUser(r), orders: r.stat_orders, spend: r.stat_spend })), total: count.c };
}
