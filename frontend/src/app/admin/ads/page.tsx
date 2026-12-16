'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { mediaUrl } from '@/lib/media';
import { requireRestaurantId } from '@/lib/session';
import { AD_STATUS_LABELS, AD_TYPE_LABELS, adStatus, type AdStatus } from '@/lib/ads';
import { AdminLayout } from '@/components/admin-layout';
import { ErrorAlert, LoadingState } from '@/components/ui-states';

interface Ad {
  id: number;
  name: string | null;
  type: string;
  mediaId: number | null;
  videoUrl: string | null;
  text: string | null;
  config: Record<string, unknown> | null;
  active: boolean;
  startsAt: string | null;
  endsAt: string | null;
  publishedAds: { id: number; pageId: number; page?: { id: number; name: string } }[];
}

interface Sede { id: number; name: string }

const STATUS_STYLE: Record<AdStatus, string> = {
  on: 'bg-[#E3F1EA] text-[#14532D]',
  sched: 'bg-[#DCE9F6] text-[#123F6B]',
  exp: 'bg-[#FBE9E7] text-[#A3281C]',
  off: 'bg-[#ECEEF0] text-[#4B5560]',
};

const TYPE_ICON: Record<string, React.ReactNode> = {
  STORY: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M5 15l4-4 4 4 3-3 3 3" /></>,
  LINK: <path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1" />,
  SUBSCRIBE: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></>,
  PRODUCT: <><circle cx="12" cy="12" r="6.5" /><circle cx="12" cy="12" r="3.2" /></>,
};

function Svg({ children, size = 16, sw = 1.6 }: { children: React.ReactNode; size?: number; sw?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;
}

const ICON_BTN = 'flex h-9 w-9 items-center justify-center rounded-[8px] text-[#5B6670] transition-colors hover:bg-[#F4F2EC] hover:text-[#0B2D45] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#003C6F] disabled:opacity-40';

function shortDate(iso: string): string {
  return new Date(iso.slice(0, 10) + 'T12:00:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '');
}

function period(a: Ad): string {
  if (!a.startsAt && !a.endsAt) return 'Sin fechas';
  if (!a.endsAt) return `Desde ${shortDate(a.startsAt!)}`;
  if (!a.startsAt) return `Hasta ${shortDate(a.endsAt)}`;
  return `${shortDate(a.startsAt)} – ${shortDate(a.endsAt)}`;
}

export default function AdsPage() {
  const [ads, setAds] = useState<Ad[]>([]);
  const [sedes, setSedes] = useState<Sede[]>([]);
  const [thumbs, setThumbs] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [st, setSt] = useState<'all' | AdStatus>('all');
  const [type, setType] = useState('all');
  const [sede, setSede] = useState('all');
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const router = useRouter();

  useEffect(() => {
    Promise.all([api.get<Ad[]>('/ads'), api.get<Sede[]>('/pages').catch(() => [] as Sede[])])
      .then(([a, s]) => { setAds(a); setSedes(s); })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'No se pudieron cargar los anuncios'))
      .finally(() => setLoading(false));
  }, []);

  // Miniaturas de las imágenes de los anuncios.
  useEffect(() => {
    const ids = Array.from(new Set(ads.map((a) => a.mediaId).filter((m): m is number => !!m && !thumbs[m])));
    ids.forEach((mid) => {
      api.get<{ url: string }>(`/media/${mid}`).then((m) => setThumbs((t) => ({ ...t, [mid]: mediaUrl(m.url) }))).catch(() => {});
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ads]);

  const counts = useMemo(() => {
    const c: Record<AdStatus, number> = { on: 0, sched: 0, exp: 0, off: 0 };
    ads.forEach((a) => { c[adStatus(a)]++; });
    return c;
  }, [ads]);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return ads.filter((a) =>
      (st === 'all' || adStatus(a) === st) &&
      (type === 'all' || a.type === type) &&
      (sede === 'all' || a.publishedAds.some((p) => String(p.pageId) === sede)) &&
      (!needle || (a.name ?? '').toLowerCase().includes(needle)),
    );
  }, [ads, q, st, type, sede]);

  async function toggle(ad: Ad) {
    setError('');
    setBusyId(ad.id);
    try {
      await api.put(`/ads/${ad.id}`, { active: !ad.active });
      setAds((all) => all.map((a) => (a.id === ad.id ? { ...a, active: !ad.active } : a)));
      toast.success(ad.active ? 'Anuncio pausado' : 'Anuncio activado');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cambiar el estado');
    } finally {
      setBusyId(null);
    }
  }

  async function duplicate(ad: Ad) {
    setError('');
    setBusyId(ad.id);
    try {
      const restaurantId = await requireRestaurantId();
      const copy = await api.post<Ad>('/ads', {
        restaurantId,
        name: `${ad.name || 'Anuncio'} (copia)`.slice(0, 80),
        type: ad.type,
        mediaId: ad.mediaId,
        videoUrl: ad.videoUrl,
        text: ad.text,
        config: ad.config,
        startsAt: ad.startsAt,
        endsAt: ad.endsAt,
        active: false,
      });
      setAds((all) => {
        const i = all.findIndex((a) => a.id === ad.id);
        const next = [...all];
        next.splice(i + 1, 0, { ...copy, publishedAds: [] });
        return next;
      });
      toast.success('Anuncio duplicado en pausa');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo duplicar el anuncio');
    } finally {
      setBusyId(null);
    }
  }

  async function remove(ad: Ad) {
    setError('');
    setBusyId(ad.id);
    try {
      // El servidor no deja borrar anuncios publicados: primero se quitan de las sedes.
      for (const p of ad.publishedAds) await api.post(`/ads/${ad.id}/unpublish`, { publishedAdId: p.id });
      await api.del(`/ads/${ad.id}`);
      setAds((all) => all.filter((a) => a.id !== ad.id));
      setConfirmId(null);
      toast.success('Anuncio eliminado');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo eliminar el anuncio');
    } finally {
      setBusyId(null);
    }
  }

  const newBtn = (
    <button type="button" onClick={() => router.push('/admin/ads/nuevo')} className="btn btn-primary">+ Nuevo anuncio</button>
  );

  return (
    <AdminLayout active="ads">
      <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h1>Anuncios</h1>
          <p className="mt-1 max-w-xl text-[13px] text-[#5B6670]">Ventanas emergentes que ven sus clientes al entrar a una sede: historias, enlaces, suscripciones y productos.</p>
        </div>
        {newBtn}
      </header>

      {error && <ErrorAlert message={error} />}

      {loading ? <LoadingState /> : (
        <>
          <div className="mb-4 grid grid-cols-3 divide-x divide-[#E4DFD3] rounded-[12px] border border-[#E4DFD3] bg-white py-3">
            {([['Activos', counts.on], ['Programados', counts.sched], ['Vencidos', counts.exp]] as const).map(([label, n]) => (
              <div key={label} className="px-3 text-center sm:px-6 sm:text-left">
                <span className="block text-[12px] text-[#5B6670]">{label}</span>
                <b className="font-serif-display text-[28px] leading-none text-[#0B2D45]">{n}</b>
              </div>
            ))}
          </div>

          <div className="mb-4 flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1 sm:max-w-[280px]">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#8D9590]"><Svg size={15}><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4 4" /></Svg></span>
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar anuncio" aria-label="Buscar anuncio" className="input pl-9" />
            </div>
            <div role="group" aria-label="Estado" className="flex max-w-full overflow-x-auto rounded-[8px] border border-[#E4DFD3] bg-white">
              {([['all', 'Todos'], ['on', 'Activos'], ['sched', 'Programados'], ['exp', 'Vencidos'], ['off', 'Pausados']] as const).map(([k, label]) => (
                <button key={k} type="button" aria-pressed={st === k} onClick={() => setSt(k)}
                  className={`min-h-[34px] whitespace-nowrap border-r border-[#E4DFD3] px-3 text-[13px] last:border-r-0 ${st === k ? 'bg-[#0B2D45] font-semibold text-white' : 'text-[#5B6670] hover:bg-[#F8F5EE]'}`}>
                  {label}
                </button>
              ))}
            </div>
            <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Tipo" className="input w-auto">
              <option value="all">Todos los tipos</option>
              {Object.entries(AD_TYPE_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
            <select value={sede} onChange={(e) => setSede(e.target.value)} aria-label="Sede" className="input w-auto">
              <option value="all">Todas las sedes</option>
              {sedes.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>

          {list.length === 0 ? (
            <div className="rounded-[12px] border border-[#E4DFD3] bg-white px-6 py-12 text-center">
              <h3 className="font-serif-display text-[22px] font-semibold text-[#0B2D45]">{ads.length ? 'Ningún anuncio coincide' : 'Aún no tiene anuncios'}</h3>
              <p className="mt-1 text-[13px] text-[#5B6670]">{ads.length ? 'Pruebe con otros filtros.' : 'Cree el primero para destacar una novedad.'}</p>
              {!ads.length && <div className="mt-4 flex justify-center">{newBtn}</div>}
            </div>
          ) : (
            <ul className="grid gap-2.5">
              {list.map((ad) => {
                const s = adStatus(ad);
                const img = ad.mediaId ? thumbs[ad.mediaId] : null;
                const name = ad.name || 'Sin nombre';
                const asking = confirmId === ad.id;
                const busy = busyId === ad.id;
                return (
                  <li key={ad.id} className="rounded-[12px] border border-[#E4DFD3] bg-white p-3 sm:px-3.5">
                    <div className="grid grid-cols-[56px_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 sm:grid-cols-[72px_minmax(0,1fr)_auto_auto] sm:gap-x-4">
                      <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-[8px] bg-[#F4F2EC] text-[#8D9590] sm:h-[72px] sm:w-[72px]">
                        {img ? <img src={img} alt="" className="h-full w-full object-cover" /> : <Svg size={28} sw={1.2}>{TYPE_ICON[ad.type] ?? TYPE_ICON.STORY}</Svg>}
                      </div>
                      <div className="min-w-0">
                        <div className="truncate font-serif-display text-[20px] font-bold leading-tight text-[#0B2D45] sm:text-[21px]">{name}</div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-[#5B6670]">
                          <span className="rounded-full bg-[#E8EDF1] px-2.5 py-0.5 text-[12px] font-medium text-[#0B2D45]">{AD_TYPE_LABELS[ad.type] ?? ad.type}</span>
                          {ad.publishedAds.length
                            ? ad.publishedAds.map((p) => <span key={p.id} className="rounded-full border border-[#E4DFD3] bg-[#F8F5EE] px-2.5 py-px text-[12px] text-[#0B2D45]">{p.page?.name ?? `Sede ${p.pageId}`}</span>)
                            : <span className="rounded-full border border-[#E4DFD3] bg-[#F8F5EE] px-2.5 py-px text-[12px] text-[#0B2D45]">Sin sedes</span>}
                          <span>{period(ad)}</span>
                        </div>
                      </div>
                      <div className="flex gap-0.5 sm:order-last">
                        <button type="button" onClick={() => router.push(`/admin/ads/${ad.id}/editar`)} aria-label={`Editar ${name}`} title="Editar" className={ICON_BTN}>
                          <Svg><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" /></Svg>
                        </button>
                        <button type="button" disabled={busy} onClick={() => duplicate(ad)} aria-label={`Duplicar ${name}`} title="Duplicar" className={ICON_BTN}>
                          <Svg><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 012-2h9" /></Svg>
                        </button>
                        <button type="button" disabled={busy} onClick={() => setConfirmId(asking ? null : ad.id)} aria-label={`Eliminar ${name}`} title="Eliminar" className={`${ICON_BTN} hover:!text-[#A3281C]`}>
                          <Svg><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></Svg>
                        </button>
                      </div>
                      <div className="col-span-3 flex items-center justify-between gap-3 text-[12px] sm:col-span-1 sm:flex-col sm:items-end sm:gap-1.5">
                        <span className={`rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${STATUS_STYLE[s]}`}>{AD_STATUS_LABELS[s]}</span>
                        <button type="button" role="switch" aria-checked={ad.active} disabled={busy} onClick={() => toggle(ad)} aria-label={`${ad.active ? 'Pausar' : 'Activar'} ${name}`}
                          className={`relative h-5 w-[34px] flex-shrink-0 rounded-full transition-colors disabled:opacity-50 ${ad.active ? 'bg-[#0B2D45]' : 'bg-[#C9CED3]'}`}>
                          <span className={`absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${ad.active ? 'translate-x-[14px]' : ''}`} />
                        </button>
                      </div>
                    </div>
                    {asking && (
                      <div role="alert" className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[#F4C7C3] bg-[#FDECEA] px-3 py-2 text-[13px] text-[#A3281C]">
                        <span>¿Eliminar «{name}»?{ad.publishedAds.length > 0 && ' Se quitará de sus sedes.'} No se puede deshacer.</span>
                        <span className="flex gap-2">
                          <button type="button" onClick={() => setConfirmId(null)} className="btn btn-secondary btn-sm">Cancelar</button>
                          <button type="button" disabled={busy} onClick={() => remove(ad)} className="btn btn-sm bg-[#A3281C] text-white hover:bg-[#8A2016]">{busy ? 'Eliminando…' : 'Sí, eliminar'}</button>
                        </span>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </AdminLayout>
  );
}
