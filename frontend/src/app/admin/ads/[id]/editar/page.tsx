'use client';
import { ErrorAlert, LoadingState } from '@/components/ui-states';


import { toast } from 'sonner';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { syncAdSedes } from '@/lib/ads';
import { AdminLayout } from '@/components/admin-layout';
import { AdEditor, type AdSavePayload, type AdValues } from '@/components/ad-editor';

interface AdDetail {
  id: number;
  name: string | null;
  type: AdValues['type'];
  mediaId: number | null;
  videoUrl: string | null;
  text: string | null;
  config: AdValues['config'];
  startsAt: string | null;
  endsAt: string | null;
  active: boolean;
  publishedAds: NonNullable<AdValues['publishedAds']>;
}

export default function EditAdPage() {
  const router = useRouter();
  const params = useParams();
  const id = Number(params?.id);
  const [ad, setAd] = useState<AdValues | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    api
      .get<AdDetail>(`/ads/${id}`)
      .then((a) => setAd({ ...a }))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'No se pudo cargar el anuncio'))
      .finally(() => setLoading(false));
  }, [id]);

  async function save(payload: AdSavePayload) {
    const { sedeIds, ...data } = payload;
    const prevSecs = ad?.config?.showAfterSeconds ?? 0;
    await api.put(`/ads/${id}`, data);
    await syncAdSedes(id, ad?.publishedAds ?? [], sedeIds, data.config.showAfterSeconds ?? 0, prevSecs !== (data.config.showAfterSeconds ?? 0));
    toast.success('Anuncio guardado');
    router.push('/admin/ads');
  }

  async function remove() {
    // El servidor no permite borrar un anuncio publicado: primero se quita de las sedes.
    for (const p of ad?.publishedAds ?? []) await api.post(`/ads/${id}/unpublish`, { publishedAdId: p.id });
    await api.del(`/ads/${id}`);
    toast.success('Anuncio eliminado');
    router.push('/admin/ads');
  }

  return (
    <AdminLayout active="ads">
      {error && <ErrorAlert message={error} />}
      {loading ? (
        <LoadingState />
      ) : ad ? (
        <AdEditor
          initial={ad}
          heading="Editar anuncio"
          crumb={ad.name || 'Sin nombre'}
          onSave={save}
          onDelete={remove}
          onCancel={() => router.push('/admin/ads')}
          headerExtra={<a href={`/admin/ads/${id}`} className="btn btn-secondary">Orden por sede</a>}
        />
      ) : null}
    </AdminLayout>
  );
}
