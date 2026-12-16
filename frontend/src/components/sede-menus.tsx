'use client';

import { useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api';

export interface MenuRow {
  id: number;
  name: string;
  pageId: number;
  active: boolean;
  visibility: string;
  categories: { id: number; children?: unknown[] }[];
}

/** Conteos derivados en el cliente: el API no los entrega agregados. */
export interface MenuCounts {
  categories: number;
  products: number;
}

function countCategories(list: { id: number; children?: unknown[] }[]): Set<number> {
  const ids = new Set<number>();
  const walk = (items: { id: number; children?: unknown[] }[]) => {
    for (const c of items) {
      ids.add(c.id);
      if (Array.isArray(c.children)) walk(c.children as { id: number; children?: unknown[] }[]);
    }
  };
  walk(list);
  return ids;
}

/** Carga cartas + conteos de categorías y productos por carta (usa /menus y /products). */
export async function loadMenusWithCounts(): Promise<{ menus: MenuRow[]; counts: Record<number, MenuCounts> }> {
  const [menus, products] = await Promise.all([
    api.get<MenuRow[]>('/menus'),
    api.get<{ categoryId: number }[]>('/products').catch(() => [] as { categoryId: number }[]),
  ]);
  const perCategory = new Map<number, number>();
  for (const p of products) perCategory.set(p.categoryId, (perCategory.get(p.categoryId) ?? 0) + 1);
  const counts: Record<number, MenuCounts> = {};
  for (const m of menus) {
    const ids = countCategories(m.categories ?? []);
    let np = 0;
    ids.forEach((cid) => { np += perCategory.get(cid) ?? 0; });
    counts[m.id] = { categories: ids.size, products: np };
  }
  return { menus, counts };
}

export function isPublished(m: { active: boolean; visibility: string }) {
  return m.active && m.visibility === 'VISIBLE';
}

export function MenuStatusBadge({ menu }: { menu: { active: boolean; visibility: string } }) {
  const label = !menu.active ? 'Papelera' : isPublished(menu) ? 'Publicada' : 'Borrador';
  const cls = isPublished(menu) ? 'bg-[#E7F3EC] text-[#2F7D5B]' : 'bg-[#EFEBE0] text-[#6F7772]';
  return <span className={`inline-flex flex-shrink-0 items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${cls}`}>{label}</span>;
}

const PlusIcon = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M12 5v14M5 12h14" />
  </svg>
);

/** Cartas de una sede: contadores, buscador y tarjetas que abren el espacio de trabajo de la carta. */
export function SedeMenus({ pageId }: { pageId: number }) {
  const [menus, setMenus] = useState<MenuRow[] | null>(null);
  const [counts, setCounts] = useState<Record<number, MenuCounts>>({});
  const [error, setError] = useState('');
  const [q, setQ] = useState('');

  useEffect(() => {
    loadMenusWithCounts()
      .then(({ menus: all, counts: c }) => {
        setMenus(all.filter((m) => m.pageId === pageId && m.active));
        setCounts(c);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'No se pudieron cargar las cartas'));
  }, [pageId]);

  const stats = useMemo(() => {
    const list = menus ?? [];
    return {
      cartas: list.length,
      pub: list.filter(isPublished).length,
      prods: list.reduce((n, m) => n + (counts[m.id]?.products ?? 0), 0),
    };
  }, [menus, counts]);

  const shown = (menus ?? []).filter((m) => m.name.toLowerCase().includes(q.trim().toLowerCase()));
  const newHref = `/admin/menus/new?pageId=${pageId}`;

  return (
    <section className="space-y-4" aria-label="Cartas de la sede">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif-display [font-variant-numeric:lining-nums] text-[26px] font-semibold leading-tight text-[#0B2D45]">Cartas de la sede</h2>
          <p className="mt-0.5 text-[13px] text-[#6F7772]">Abra una carta para administrar sus categorías y productos.</p>
        </div>
        <a href={newHref} className="btn btn-primary min-h-[40px]">{PlusIcon} Nueva carta</a>
      </div>

      {error && <p role="alert" className="text-[13px] text-[#B42318]">{error}</p>}

      {menus && (
        <>
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {[['Cartas', stats.cartas], ['Publicadas', stats.pub], ['Productos', stats.prods]].map(([l, n]) => (
              <div key={l} className="rounded-[10px] border border-[#E4DFD3] bg-[#F8F5EE] px-3 py-2.5 sm:px-4">
                <span className="text-[12px] text-[#6F7772]">{l}</span>
                <b className="block text-[24px] font-semibold leading-tight text-[#0B2D45] sm:text-[26px]">{n}</b>
              </div>
            ))}
          </div>

          {menus.length > 0 && (
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar carta en esta sede" aria-label="Buscar carta" className="input h-10 max-w-sm" />
          )}

          {menus.length === 0 ? (
            <div className="card px-6 py-10 text-center">
              <h3 className="font-serif-display [font-variant-numeric:lining-nums] text-[24px] font-semibold text-[#0B2D45]">Esta sede aún no tiene cartas</h3>
              <p className="mx-auto mt-1 max-w-sm text-[13px] text-[#6F7772]">Cree la primera carta para que sus clientes puedan verla.</p>
              <a href={newHref} className="btn btn-primary mt-4 min-h-[40px]">{PlusIcon} Crear carta</a>
            </div>
          ) : shown.length === 0 ? (
            <div className="card px-6 py-8 text-center text-[13px] text-[#6F7772]">Ninguna carta coincide con “{q}”.</div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {shown.map((m) => {
                const c = counts[m.id] ?? { categories: m.categories.length, products: 0 };
                return (
                  <article key={m.id} className="card flex flex-col gap-3 p-4 transition-colors hover:border-[#C9A85C] sm:p-[18px]">
                    <a href={`/admin/menus/${m.id}/categories`} className="flex flex-col gap-3 text-left">
                      <span className="flex items-center justify-between gap-2">
                        <h3 className="font-serif-display [font-variant-numeric:lining-nums] min-w-0 truncate text-[24px] font-semibold leading-tight text-[#0B2D45]">{m.name}</h3>
                        <MenuStatusBadge menu={m} />
                      </span>
                      <span className="flex gap-5 text-[13px] text-[#6F7772]">
                        <span><b className="block text-[18px] font-semibold text-[#0B2D45]">{c.categories}</b>{c.categories === 1 ? 'categoría' : 'categorías'}</span>
                        <span><b className="block text-[18px] font-semibold text-[#0B2D45]">{c.products}</b>{c.products === 1 ? 'producto' : 'productos'}</span>
                      </span>
                    </a>
                    <div className="flex items-center justify-between gap-3 border-t border-[#EFEBE0] pt-2">
                      <a href={`/admin/menus/${m.id}/categories`} className="inline-flex min-h-[40px] items-center text-[13px] font-medium text-[#0B2D45]">Abrir y administrar →</a>
                      <a href={`/admin/menus/${m.id}`} className="inline-flex min-h-[40px] items-center px-1 text-[13px] text-[#6F7772] hover:text-[#0B2D45]">Configuración</a>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
      {menus === null && !error && <p className="text-[13px] text-[#6F7772]">Cargando…</p>}
    </section>
  );
}
