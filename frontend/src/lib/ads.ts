import { api } from './api';

export type AdStatus = 'on' | 'sched' | 'exp' | 'off';

export const AD_TYPE_LABELS: Record<string, string> = { STORY: 'Historia', LINK: 'Enlace', SUBSCRIBE: 'Suscríbete', PRODUCT: 'Producto' };

export const AD_STATUS_LABELS: Record<AdStatus, string> = { on: 'Activo', sched: 'Programado', exp: 'Vencido', off: 'Pausado' };

/** Fecha local de hoy como AAAA-MM-DD. */
export function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Estado de un anuncio según `active` y su rango de fechas. */
export function adStatus(a: { active: boolean; startsAt: string | null; endsAt: string | null }, today = todayKey()): AdStatus {
  if (!a.active) return 'off';
  if (a.startsAt && a.startsAt.slice(0, 10) > today) return 'sched';
  if (a.endsAt && a.endsAt.slice(0, 10) < today) return 'exp';
  return 'on';
}

export interface PublishedRef { id: number; pageId: number; sortOrder?: number; showAfterSeconds?: number }

/**
 * Deja el anuncio publicado exactamente en las sedes elegidas. Si `resync` (cambiaron los segundos de espera),
 * se vuelve a publicar en esa sede (conservando el orden) para que el cambio llegue al público.
 */
export async function syncAdSedes(adId: number, current: PublishedRef[], wanted: number[], showAfterSeconds: number, resync: boolean): Promise<void> {
  for (const p of current) {
    if (!wanted.includes(p.pageId) || resync) {
      await api.post(`/ads/${adId}/unpublish`, { publishedAdId: p.id });
    }
  }
  for (const pageId of wanted) {
    const prev = current.find((p) => p.pageId === pageId);
    if (prev && !resync) continue;
    await api.post(`/ads/${adId}/publish`, { pageId, showAfterSeconds, sortOrder: prev?.sortOrder ?? 0 });
  }
}
