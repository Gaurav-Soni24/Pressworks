import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/components/ui';
import { orderApi } from '@/services';

/** Reorder and invoice actions shared by the dashboard, order list and order detail. */
export function useOrderActions() {
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [downloading, setDownloading] = useState(null);

  const reorder = useMutation({
    mutationFn: (orderId) => orderApi.reorder(orderId),
    onSuccess: (order) => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Reorder ready', `${order.orderNumber} uses your approved artwork — confirm checkout to place it.`);
      navigate(`/checkout/${order._id}`);
    },
    onError: (err) => toast.error('Could not reorder', err.message),
  });

  const downloadInvoice = async (order) => {
    setDownloading(order._id);
    try {
      await orderApi.invoice(order._id, order.orderNumber);
    } catch (err) {
      toast.error('Invoice unavailable', err.message);
    } finally {
      setDownloading(null);
    }
  };

  return {
    reorder: (orderId) => reorder.mutate(orderId),
    reorderingId: reorder.isPending ? reorder.variables : null,
    downloadInvoice,
    downloadingId: downloading,
  };
}
