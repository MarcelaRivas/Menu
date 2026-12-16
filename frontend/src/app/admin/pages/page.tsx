'use client';

import { useState, useEffect, useMemo } from 'react';
import { api } from '@/lib/api';
import { mediaUrl } from '@/lib/media';
import { AdminLayout } from '@/components/admin-layout';
import { ZeusPriceSync } from '@/components/zeus-price-sync';
import { loadMenusWithCounts, isPublished, type MenuRow, type MenuCounts } from '@/components/sede-menus';

interface Page {
  id: number;
  name: string;
  slug: string;
  contactInfo?: string | null;
  active: boolean;
  design?: { backgroundMediaId?: number | null } | null;
}

const PlusIcon = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export default function PagesPage() {
  const [pages, setPages] = useState<Page[]>([]);
  const [menus, setMenus] = useState<MenuRow[]>([]);
  const [counts, setCounts] = useState<Record<number, MenuCounts>>({});
  const [covers, setCovers] = useState<Record<number, string>>({});
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get<Page[]>('/pages').then((data) => {
      setPages(data);
      data.forEach((p) => {
        const mid = p.design?.backgroundMediaId;
        if (!mid) return;
        api.get<{ url: string }>(`/media/${mid}`)
          .then((m) => setCovers((c) => ({ ...c, [p.id]: mediaUrl(m.url) })))
          .catch(() => {});
      });
    }).catch(console.error).finally(() => setLoading(false));
    loadMenusWithCounts().then(({ menus: m, counts: c }) => { setMenus(m); setCounts(c); }).catch(() => {});
  }, []);

  const filtered = pages.filter((p) => {
    const q = search.trim().toLowerCase();
    return !q || p.name.toLowerCase().includes(q) || p.slug.toLowerCase().includes(q);
  });

  const stats = useMemo(() => {
    const map: Record<number, { cartas: number; pub: number; prods: number }> = {};
    for (const m of menus) {
      if (!m.active) continue;
      const s = (map[m.pageId] ??= { cartas: 0, pub: 0, prods: 0 });
      s.cartas++;
      if (isPublished(m)) s.pub++;
      s.prods += counts[m.id]?.products ?? 0;
    }
    return map;
  }, [menus, counts]);

  return (
    <AdminLayout active="pages">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1>Sedes</h1>
          <p className="mt-1 text-[13px] text-[#6F7772]">Elija una sede para administrar sus cartas, categorías y productos.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ZeusPriceSync label="Actualizar precios (todas las cartas)" />
          <a href="/admin/restaurant" className="btn btn-secondary min-h-[40px]">Restaurante y diseño</a>
          <a href="/admin/pages/new" className="btn btn-primary min-h-[40px]">{PlusIcon} Nueva sede</a>
        </div>
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="input h-10 max-w-sm flex-1"
          placeholder="Buscar sede"
          aria-label="Buscar sedes"
        />
        <a href="/sede-principal" target="_blank" rel="noopener" className="inline-flex min-h-[40px] items-center text-[13px] text-[#6F7772] hover:text-[#0B2D45]">
          Ver página principal ↗
        </a>
      </div>

      {loading ? (
        <p className="text-sm text-[#6F7772]">Cargando…</p>
      ) : filtered.length === 0 ? (
        <div className="card px-6 py-10 text-center">
          <h2 className="font-serif-display [font-variant-numeric:lining-nums] text-[24px] font-semibold text-[#0B2D45]">{pages.length ? 'Sin resultados' : 'Aún no hay sedes'}</h2>
          <p className="mt-1 text-[13px] text-[#6F7772]">{pages.length ? `Ninguna sede coincide con “${search}”.` : 'Cree su primera sede para comenzar.'}</p>
          {!pages.length && <a href="/admin/pages/new" className="btn btn-primary mt-4 min-h-[40px]">{PlusIcon} Nueva sede</a>}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((page) => {
            const s = stats[page.id] ?? { cartas: 0, pub: 0, prods: 0 };
            const addr = page.contactInfo?.split('\n')[0]?.trim();
            const cover = covers[page.id];
            return (
              <a key={page.id} href={`/admin/pages/${page.id}`} className="card flex flex-col overflow-hidden transition-colors hover:border-[#C9A85C]">
                <div className="grid aspect-[16/7] place-items-center overflow-hidden bg-gradient-to-br from-[#EFEBE0] to-[#E4DFD3] text-[#9AA19B]">
                  {cover ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={cover} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M3 9l1.5-5h15L21 9M4 9v11h16V9M4 9c0 1.7 1.3 3 3 3s3-1.3 3-3c0 1.7 1.3 3 3 3s3-1.3 3-3c0 1.7 1.3 3 3 3s3-1.3 3-3M9 20v-6h6v6" />
                    </svg>
                  )}
                </div>
                <div className="flex flex-col gap-2.5 px-[18px] pb-[18px] pt-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-serif-display [font-variant-numeric:lining-nums] min-w-0 truncate text-[26px] font-semibold leading-tight text-[#0B2D45]">{page.name}</h2>
                    <span className={`inline-flex flex-shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${page.active ? 'bg-[#E7F3EC] text-[#2F7D5B]' : 'bg-[#EFEBE0] text-[#6F7772]'}`}>
                      {page.active ? 'Activa' : 'Sin publicar'}
                    </span>
                  </div>
                  {addr && <p className="m-0 truncate text-[13px] text-[#6F7772]">{addr}</p>}
                  <div className="flex gap-5 text-[13px] text-[#6F7772]">
                    <span><b className="block text-[18px] font-semibold text-[#0B2D45]">{s.cartas}</b>{s.cartas === 1 ? 'carta' : 'cartas'}</span>
                    <span><b className="block text-[18px] font-semibold text-[#0B2D45]">{s.pub}</b>{s.pub === 1 ? 'publicada' : 'publicadas'}</span>
                    <span><b className="block text-[18px] font-semibold text-[#0B2D45]">{s.prods}</b>{s.prods === 1 ? 'producto' : 'productos'}</span>
                  </div>
                  <span className="text-[13px] font-medium text-[#0B2D45]">Administrar sede →</span>
                </div>
              </a>
            );
          })}
        </div>
      )}
    </AdminLayout>
  );
}
