import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KanbanSquare, MoreHorizontal, Search, ShieldCheck, ShieldOff, UserCheck, UserX, Users } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '@/components/shared/PageHeader';
import {
  Badge,
  Button,
  ConfirmDialog,
  DropdownMenu,
  EmptyState,
  ErrorState,
  Input,
  Pagination,
  Panel,
  Select,
  SkeletonRows,
  Table,
  TD,
  TH,
  THead,
  TR,
  useToast,
} from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { useDebounce } from '@/hooks/useDebounce';
import { date, money, number, relative } from '@/lib/format';
import { keys } from '@/lib/queryClient';
import { adminApi } from '@/services';

/** Describes a pending change so the confirm dialog can explain its consequence. */
function describe(action) {
  if (!action) return {};
  const { user, patch } = action;
  if (patch.role === 'admin')
    return { title: `Make ${user.name} an administrator?`, description: 'They will get full access to orders, production files, customers and reports.', label: 'Grant admin', tone: 'primary' };
  if (patch.role === 'customer')
    return { title: `Remove admin access from ${user.name}?`, description: 'They will only see their own orders and designs.', label: 'Remove access', tone: 'danger' };
  if (patch.isActive === false)
    return { title: `Deactivate ${user.name}?`, description: 'They will be signed out and unable to sign in. Orders and history are kept.', label: 'Deactivate', tone: 'danger' };
  return { title: `Reactivate ${user.name}?`, description: 'They will be able to sign in again.', label: 'Reactivate', tone: 'primary' };
}

export default function UsersPage() {
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user: me } = useAuth();
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [action, setAction] = useState(null);
  const debounced = useDebounce(search.trim(), 300);

  const params = { page, limit: 20, search: debounced || undefined, role: role || undefined, status: status || undefined };
  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: keys.admin.users(params),
    queryFn: () => adminApi.users(params),
    placeholderData: keepPreviousData,
  });

  const update = useMutation({
    mutationFn: () => adminApi.updateUser(action.user._id, action.patch),
    onSuccess: (user) => {
      toast.success('User updated', `${user.name} is now ${user.isActive ? user.role : 'deactivated'}.`);
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      setAction(null);
    },
    onError: (err) => {
      toast.error('Update failed', err.message);
      setAction(null);
    },
  });

  const filterChange = (setter) => (e) => {
    setter(e.target.value);
    setPage(1);
  };

  const menuFor = (user) => {
    const isSelf = user._id === me?._id;
    return [
      { label: 'View jobs', icon: KanbanSquare, onSelect: () => navigate(`/admin/jobs?customer=${user._id}&view=all`) },
      !isSelf && { divider: true, key: 'd' },
      !isSelf &&
        (user.role === 'admin'
          ? { label: 'Remove admin access', icon: ShieldOff, onSelect: () => setAction({ user, patch: { role: 'customer' } }) }
          : { label: 'Make administrator', icon: ShieldCheck, onSelect: () => setAction({ user, patch: { role: 'admin' } }) }),
      !isSelf &&
        (user.isActive
          ? { label: 'Deactivate account', icon: UserX, danger: true, onSelect: () => setAction({ user, patch: { isActive: false } }) }
          : { label: 'Reactivate account', icon: UserCheck, onSelect: () => setAction({ user, patch: { isActive: true } }) }),
    ];
  };

  const items = data?.items ?? [];
  const copy = describe(action);

  return (
    <>
      <PageHeader eyebrow="Accounts" title="Users" description="Customers and staff on the platform. Roles are enforced by the API on every request." />

      <Panel>
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
          <div className="relative min-w-56 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
            <Input size="sm" type="search" value={search} onChange={filterChange(setSearch)} placeholder="Search name, email or company" aria-label="Search users" className="pl-9!" />
          </div>
          <Select size="sm" className="w-36" aria-label="Role" value={role} onChange={filterChange(setRole)}>
            <option value="">All roles</option>
            <option value="customer">Customers</option>
            <option value="admin">Admins</option>
          </Select>
          <Select size="sm" className="w-36" aria-label="Status" value={status} onChange={filterChange(setStatus)}>
            <option value="">Any status</option>
            <option value="active">Active</option>
            <option value="inactive">Deactivated</option>
          </Select>
        </div>

        {error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : isLoading ? (
          <SkeletonRows rows={8} className="p-4" />
        ) : items.length === 0 ? (
          <EmptyState icon={Users} title="No users found" description="Try a different search or filter." />
        ) : (
          <div className={isFetching ? 'opacity-70 transition-opacity' : 'transition-opacity'}>
            <div className="hidden md:block">
              <Table>
                <THead>
                  <tr>
                    <TH>User</TH>
                    <TH>Role</TH>
                    <TH>Status</TH>
                    <TH align="right">Paid orders</TH>
                    <TH align="right">Lifetime spend</TH>
                    <TH>Last sign-in</TH>
                    <TH>Joined</TH>
                    <TH>
                      <span className="sr-only">Actions</span>
                    </TH>
                  </tr>
                </THead>
                <tbody>
                  {items.map((user) => (
                    <TR key={user._id}>
                      <TD>
                        <div className="flex items-center gap-3">
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-sunken font-display text-xs font-semibold text-ink-2">
                            {user.name.slice(0, 1).toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <p className="max-w-56 truncate font-medium">
                              {user.name}
                              {user._id === me?._id && <span className="ml-1.5 text-xs font-normal text-muted">(you)</span>}
                            </p>
                            <p className="max-w-56 truncate text-xs text-muted">
                              {user.email}
                              {user.company ? ` · ${user.company}` : ''}
                            </p>
                          </div>
                        </div>
                      </TD>
                      <TD>
                        <Badge tone={user.role === 'admin' ? 'dark' : 'neutral'}>{user.role === 'admin' ? 'Admin' : 'Customer'}</Badge>
                      </TD>
                      <TD>
                        <Badge tone={user.isActive ? 'success' : 'danger'} dot>
                          {user.isActive ? 'Active' : 'Deactivated'}
                        </Badge>
                      </TD>
                      <TD align="right" className="num">{number(user.orders)}</TD>
                      <TD align="right" className="num">{money(user.spend)}</TD>
                      <TD className="text-muted">{relative(user.lastLoginAt)}</TD>
                      <TD className="num text-muted">{date(user.createdAt)}</TD>
                      <TD align="right">
                        <DropdownMenu
                          trigger={({ toggle, ...aria }) => (
                            <Button size="icon-sm" variant="ghost" onClick={toggle} {...aria} aria-label={`Actions for ${user.name}`}>
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          )}
                          items={menuFor(user)}
                        />
                      </TD>
                    </TR>
                  ))}
                </tbody>
              </Table>
            </div>

            <ul className="divide-y divide-line md:hidden">
              {items.map((user) => (
                <li key={user._id} className="flex items-start gap-3 px-4 py-3.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{user.name}</p>
                    <p className="truncate text-xs text-muted">{user.email}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <Badge tone={user.role === 'admin' ? 'dark' : 'neutral'}>{user.role === 'admin' ? 'Admin' : 'Customer'}</Badge>
                      <Badge tone={user.isActive ? 'success' : 'danger'} dot>
                        {user.isActive ? 'Active' : 'Deactivated'}
                      </Badge>
                      <span className="num text-xs text-muted">
                        {number(user.orders)} orders · {money(user.spend)}
                      </span>
                    </div>
                  </div>
                  <DropdownMenu
                    trigger={({ toggle, ...aria }) => (
                      <Button size="icon-sm" variant="ghost" onClick={toggle} {...aria} aria-label={`Actions for ${user.name}`}>
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    )}
                    items={menuFor(user)}
                  />
                </li>
              ))}
            </ul>
            <Pagination meta={data.meta} onPage={setPage} />
          </div>
        )}
      </Panel>

      <ConfirmDialog
        open={Boolean(action)}
        onClose={() => setAction(null)}
        onConfirm={() => update.mutate()}
        loading={update.isPending}
        title={copy.title}
        description={copy.description}
        confirmLabel={copy.label}
        tone={copy.tone}
      />
    </>
  );
}
