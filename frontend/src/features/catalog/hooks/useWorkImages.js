import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { assetUrl } from '@/lib/api';
import { keys } from '@/lib/queryClient';
import { catalogApi } from '@/services';

/**
 * Real photographs of finished jobs (the published gallery), indexed so product
 * tiles and division tiles can show actual work instead of an icon. Shares the
 * gallery query cache with the gallery pages, so it costs one request at most.
 */
export function useWorkImages() {
  const gallery = useQuery({ queryKey: keys.gallery(), queryFn: () => catalogApi.gallery(), staleTime: 5 * 60_000 });
  return useMemo(() => {
    const byProduct = new Map();
    const byDivision = new Map();
    const shots = [];
    for (const item of gallery.data ?? []) {
      const id = item.image?._id ?? item.image;
      if (!id) continue;
      const shot = { src: assetUrl(id), alt: item.title, width: item.image.widthPx, height: item.image.heightPx, item };
      shots.push(shot);
      if (item.product?._id && !byProduct.has(item.product._id)) byProduct.set(item.product._id, shot);
      if (item.division?.key && !byDivision.has(item.division.key)) byDivision.set(item.division.key, shot);
    }
    return { byProduct, byDivision, shots, isLoading: gallery.isLoading };
  }, [gallery.data, gallery.isLoading]);
}
