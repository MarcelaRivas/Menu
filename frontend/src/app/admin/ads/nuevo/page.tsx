'use client';

import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { requireRestaurantId } from '@/lib/session';
import { syncAdSedes } from '@/lib/ads';
import { AdminLayout } from '@/components/admin-layout';
import { AdEditor, type AdSavePayload } from '@/components/ad-editor';

export default function NewAdPage() {
  const router = useRouter();

  async function save(payload: AdSavePayload) {
    const restaurantId = await requireRestaurantId();
    const { sedeIds, ...data } = payload;
    const created = await api.post<{ id: number }>('/ads', { restaurantId, ...data });
    try {
      await syncAdSedes(created.id, [], sedeIds, data.config.showAfterSeconds ?? 0, false);
    } catch (e) {
      toast.error('El anuncio se creó, pero no se pudo publicar en todas las sedes. Revíselo.');
      router.push(`/admin/ads/${created.id}/editar`);
      return;
    }
    toast.success('Anuncio creado');
    router.push('/admin/ads');
  }

  return (
    <AdminLayout active="ads">
      <AdEditor initial={null} heading="Nuevo anuncio" crumb="Nuevo anuncio" onSave={save} onCancel={() => router.push('/admin/ads')} />
    </AdminLayout>
  );
}
