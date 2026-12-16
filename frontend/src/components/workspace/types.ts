export type Status = 'v' | 'o' | 'a';

export interface Cat {
  id: number;
  menuId: number;
  parentId: number | null;
  name: string;
  description: string;
  visibility: string;
  sortOrder: number;
  // El resto de campos de configuración viajan tal cual hacia CategoryForm.
  [key: string]: unknown;
}

export interface Prod {
  id: number;
  categoryId: number;
  name: string;
  type: string;
  visibility: string;
  hidePrices: boolean;
  recommended: boolean;
  isNew: boolean;
  soldOut: boolean;
  sortOrder: number;
  prices: { name: string; value: number | string }[];
  productMedia?: { mediaId: number; sortOrder: number; media: { id: number; url: string } }[];
  [key: string]: unknown;
}

export const STATUS_LABEL: Record<Status, string> = { v: 'Visible', o: 'Oculto', a: 'Agotado' };

export function statusOf(p: Prod): Status {
  if (p.soldOut) return 'a';
  return p.visibility === 'VISIBLE' ? 'v' : 'o';
}

/** Campos que hay que escribir para llegar a un estado. */
export function statusPatch(s: Status): { visibility: string; soldOut: boolean } {
  if (s === 'a') return { visibility: 'VISIBLE', soldOut: true };
  return { visibility: s === 'v' ? 'VISIBLE' : 'HIDDEN', soldOut: false };
}

export function money(v: number | string | undefined | null): string {
  const n = Number(v ?? 0);
  return '$' + n.toLocaleString('es-CO', { maximumFractionDigits: 0 });
}

export function firstPrice(p: Prod): number {
  return Number(p.prices?.[0]?.value ?? 0);
}

export function errText(e: unknown, fallback: string): string {
  return e instanceof Error && e.message ? e.message : fallback;
}

export const bySort = <T extends { sortOrder: number; id: number }>(a: T, b: T) =>
  a.sortOrder - b.sortOrder || a.id - b.id;
