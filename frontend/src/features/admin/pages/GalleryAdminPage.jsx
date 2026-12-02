import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff, Images, Pencil, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge, Button, ConfirmDialog, EmptyState, ErrorState, Panel, SegmentedControl, Select, Skeleton, useToast } from '@/components/ui';
import { assetUrl } from '@/lib/api';
import { keys } from '@/lib/queryClient';
import { adminApi } from '@/services';
import { GalleryItemModal } from '../components/GalleryItemModal';
import { galleryFormValues, idOf, toGalleryPayload } from '../lib/gallery';

export default function GalleryAdminPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(undefined); // undefined = closed, null = new
  const [toDelete, setToDelete] = useState(null);
  const [division, setDivision] = useState('');
  const [status, setStatus] = useState('all');

  const { data = [], isLoading, error, refetch } = useQuery({ queryKey: keys.admin.gallery, queryFn: adminApi.gallery });
  const refresh = () => queryClient.invalidateQueries({ queryKey: keys.admin.gallery });

  const divisions = useMemo(() => [...new Map(data.filter((i) => i.division?._id).map((i) => [i.division._id, i.division])).values()], [data]);
  const items = data.filter(
    (i) => (!division || idOf(i.division) === division) && (status === 'all' || (status === 'published' ? i.isPublished : !i.isPublished)),
  );

  const togglePublish = useMutation({
    mutationFn: (item) =>
      adminApi.updateGalleryItem(
        item._id,
        toGalleryPayload(galleryFormValues(item, { isPublished: !item.isPublished })),
      ),
    onSuccess: (item) => {
      toast.success(item.isPublished ? 'Published' : 'Hidden from gallery', item.title);
      refresh();
    },
    onError: (err) => toast.error('Could not update', err.message),
  });

  const remove = useMutation({
    mutationFn: (id) => adminApi.deleteGalleryItem(id),
    onSuccess: () => {
      toast.success('Gallery item deleted');
      setToDelete(null);
      refresh();
    },
    onError: (err) => toast.error('Could not delete', err.message),
  });

  return (
    <>
      <PageHeader
        eyebrow="Marketing"
        title="Gallery"
        description="Finished jobs shown on the public gallery — proof of quality across every division."
        actions={
          <Button variant="primary" icon={Plus} onClick={() => setEditing(null)}>
            Add item
          </Button>
        }
      />

      <Panel>
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
          <Select size="sm" className="w-48" aria-label="Division" value={division} onChange={(e) => setDivision(e.target.value)}>
            <option value="">All divisions</option>
            {divisions.map((d) => (
              <option key={d._id} value={d._id}>
                {d.name}
              </option>
            ))}
          </Select>
          <SegmentedControl
            label="Publication status"
            value={status}
            onChange={setStatus}
            options={[
              { value: 'all', label: 'All' },
              { value: 'published', label: 'Published' },
              { value: 'hidden', label: 'Hidden' },
            ]}
          />
          <span className="num ml-auto text-[13px] text-muted">{items.length} items</span>
        </div>

        {error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : isLoading ? (
          <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="aspect-[4/3]" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={Images}
            title={data.length ? 'Nothing matches these filters' : 'The gallery is empty'}
            description="Add photos of finished work, tagged by division and product."
            action={
              <Button icon={Plus} onClick={() => setEditing(null)}>
                Add item
              </Button>
            }
          />
        ) : (
          <ul className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <li key={item._id} className="flex flex-col overflow-hidden rounded-md border border-line bg-white">
                <div className="relative aspect-[4/3] bg-sunken">
                  <img src={assetUrl(idOf(item.image))} alt={item.title} loading="lazy" className={`h-full w-full object-cover ${item.isPublished ? '' : 'opacity-60 grayscale'}`} />
                  <div className="absolute top-2 left-2 flex gap-1">
                    <Badge tone={item.isPublished ? 'success' : 'neutral'} dot>
                      {item.isPublished ? 'Published' : 'Hidden'}
                    </Badge>
                  </div>
                </div>
                <div className="flex flex-1 flex-col gap-1 p-3">
                  <p className="eyebrow">{item.division?.name}</p>
                  <p className="font-medium">{item.title}</p>
                  {item.client && <p className="text-[13px] text-ink-2">{item.client}</p>}
                  {item.specs && <p className="font-mono text-2xs text-muted">{item.specs}</p>}
                  {item.product?.name && <p className="text-xs text-muted">Product: {item.product.name}</p>}
                  <div className="mt-auto flex items-center gap-1 pt-3">
                    <Button size="xs" icon={Pencil} onClick={() => setEditing(item)}>
                      Edit
                    </Button>
                    <Button
                      size="xs"
                      variant="ghost"
                      icon={item.isPublished ? EyeOff : Eye}
                      loading={togglePublish.isPending && togglePublish.variables?._id === item._id}
                      onClick={() => togglePublish.mutate(item)}
                    >
                      {item.isPublished ? 'Hide' : 'Publish'}
                    </Button>
                    <Button size="icon-sm" variant="danger-ghost" className="ml-auto" aria-label={`Delete ${item.title}`} onClick={() => setToDelete(item)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <GalleryItemModal open={editing !== undefined} onClose={() => setEditing(undefined)} item={editing ?? undefined} />
      <ConfirmDialog
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        onConfirm={() => remove.mutate(toDelete._id)}
        loading={remove.isPending}
        tone="danger"
        title={`Delete “${toDelete?.title}”?`}
        description="It is removed from the public gallery immediately. This cannot be undone."
        confirmLabel="Delete item"
      />
    </>
  );
}
