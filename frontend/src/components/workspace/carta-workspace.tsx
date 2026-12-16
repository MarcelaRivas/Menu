'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { getRestaurant } from '@/lib/session';
import { CategoryForm } from '@/components/category-form';
import { ProductForm } from '@/components/product-form';
import { CategoryPanel, type DragState, type Zone } from './category-panel';
import { ProductRow } from './product-row';
import { TrashDrawer } from './trash-drawer';
import { ZeusPriceSync } from '@/components/zeus-price-sync';
import { ICog, IEye, IPlus, ISearch, ITrash } from './icons';
import { bySort, errText, firstPrice, statusOf, statusPatch, type Cat, type Prod, type Status } from './types';

interface MenuInfo {
  id: number;
  name: string;
  visibility: string;
  pageId: number;
}
interface PageInfo {
  id: number;
  name: string;
  slug: string;
}

type Filter = 'all' | Status;
type Sort = 'manual' | 'name' | 'price';

const FILTERS: { k: Filter; l: string; on: string }[] = [
  { k: 'all', l: 'Todos', on: 'bg-[#0B2D45] text-white font-semibold' },
  { k: 'v', l: 'Visibles', on: 'bg-[#E3F1EA] text-[#0B3B2E] font-semibold' },
  { k: 'o', l: 'Ocultos', on: 'bg-[#ECEEF0] text-[#4B5560] font-semibold' },
  { k: 'a', l: 'Agotados', on: 'bg-[#FBE9E7] text-[#A3281C] font-semibold' },
];

const CARD = 'rounded-[12px] border border-[#E4DFD3] bg-white shadow-[0_1px_2px_rgba(11,45,69,.06)]';
const SELECT = 'input !mb-0 !w-auto !py-1.5 text-[13px]';

export function CartaWorkspace({ menuId }: { menuId: number }) {
  const [menu, setMenu] = useState<MenuInfo | null>(null);
  const [page, setPage] = useState<PageInfo | null>(null);
  const [restSlug, setRestSlug] = useState('');
  const [cats, setCats] = useState<Cat[]>([]);
  const [prods, setProds] = useState<Prod[]>([]);
  const [tCats, setTCats] = useState<Cat[]>([]);
  const [tProds, setTProds] = useState<Prod[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selCatId, setSelCatId] = useState<number | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<Sort>('manual');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<Set<number>>(new Set());
  const [quick, setQuick] = useState(false);
  const [qName, setQName] = useState('');
  const [qPrice, setQPrice] = useState('');
  const [trashOpen, setTrashOpen] = useState(false);
  const [catForm, setCatForm] = useState<{ category: Partial<Cat> | null } | null>(null);
  const [prodForm, setProdForm] = useState<{ product: Partial<Prod> | null; categoryId: number } | null>(null);
  const [overProd, setOverProd] = useState<{ id: number; pos: 'top' | 'bottom' } | null>(null);
  const [dragProd, setDragProd] = useState<number | null>(null);

  const drag = useRef<DragState>(null);
  const prodsRef = useRef<Prod[]>([]);
  const catsRef = useRef<Cat[]>([]);
  const qNameRef = useRef<HTMLInputElement>(null);
  prodsRef.current = prods;
  catsRef.current = cats;

  /* ---------- Carga ---------- */
  const reload = useCallback(async () => {
    try {
      const [cs, ps, tcs, tps] = await Promise.all([
        api.get<Cat[]>(`/categories?menuId=${menuId}`),
        api.get<Prod[]>('/products'),
        api.get<Cat[]>(`/categories?menuId=${menuId}&trashed=true`),
        api.get<Prod[]>('/products?trashed=true'),
      ]);
      const ids = new Set(cs.map((c) => c.id));
      setCats(cs);
      setProds(ps.filter((p) => ids.has(p.categoryId)));
      setTCats(tcs);
      setTProds(tps.filter((p) => ids.has(p.categoryId)));
      setError('');
    } catch (e) {
      setError(errText(e, 'No se pudo cargar la carta'));
    }
  }, [menuId]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const m = await api.get<MenuInfo>(`/menus/${menuId}`);
        if (!alive) return;
        setMenu(m);
        api.get<PageInfo>(`/pages/${m.pageId}`).then((pg) => alive && setPage(pg)).catch(() => {});
        getRestaurant().then((r) => alive && r && setRestSlug(r.slug));
      } catch (e) {
        if (alive) setError(errText(e, 'No se pudo cargar la carta'));
      }
      await reload();
      if (alive) setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [menuId, reload]);

  /* ---------- Derivados ---------- */
  const roots = useMemo(() => cats.filter((c) => !c.parentId).sort(bySort), [cats]);
  const kidsOf = useCallback((id: number) => cats.filter((c) => c.parentId === id).sort(bySort), [cats]);
  const flatCats = useMemo(() => roots.flatMap((r) => [r, ...kidsOf(r.id)]), [roots, kidsOf]);

  // Selección inicial de categoría (admite ?cat=ID) y reajuste si desaparece.
  useEffect(() => {
    if (!cats.length) {
      if (selCatId !== null) setSelCatId(null);
      return;
    }
    if (selCatId && cats.some((c) => c.id === selCatId)) return;
    let wanted = 0;
    try {
      wanted = Number(new URLSearchParams(window.location.search).get('cat'));
    } catch {
      /* sin URL */
    }
    setSelCatId(cats.some((c) => c.id === wanted) ? wanted : (roots[0]?.id ?? null));
  }, [cats, roots, selCatId]);

  const selCat = cats.find((c) => c.id === selCatId) ?? null;
  const catName = (id: number) => cats.find((c) => c.id === id)?.name ?? tCats.find((c) => c.id === id)?.name ?? '—';
  const countIn = (c: Cat) => {
    const ids = new Set([c.id, ...kidsOf(c.id).map((k) => k.id)]);
    return prods.filter((p) => ids.has(p.categoryId)).length;
  };

  const ql = q.trim().toLowerCase();
  function shown(list: Prod[]) {
    let r = list.filter((p) => (filter === 'all' || statusOf(p) === filter) && (!ql || p.name.toLowerCase().includes(ql)));
    r = [...r].sort(bySort);
    if (sort === 'name') r.sort((a, b) => a.name.localeCompare(b.name, 'es'));
    if (sort === 'price') r.sort((a, b) => firstPrice(a) - firstPrice(b));
    return r;
  }
  const ownAll = selCat ? prods.filter((p) => p.categoryId === selCat.id) : [];
  const own = shown(ownAll);
  const groups = selCat ? kidsOf(selCat.id).map((k) => ({ k, all: prods.filter((p) => p.categoryId === k.id), list: shown(prods.filter((p) => p.categoryId === k.id)) })) : [];
  const totalHere = ownAll.length + groups.reduce((n, g) => n + g.all.length, 0);
  const visibleCount = prods.filter((p) => statusOf(p) === 'v').length;

  /* ---------- Escritura con deshacer ---------- */
  async function patchProds(changes: Record<number, Partial<Prod>>) {
    const calls: Promise<unknown>[] = [];
    const next = prodsRef.current.map((p) => {
      const ch = changes[p.id];
      if (!ch) return p;
      if (ch.categoryId !== undefined && ch.categoryId !== p.categoryId) {
        calls.push(api.post(`/products/${p.id}/move`, { categoryId: ch.categoryId }));
      }
      const patch: Record<string, unknown> = {};
      (['visibility', 'soldOut', 'sortOrder'] as const).forEach((k) => {
        if (ch[k] !== undefined && ch[k] !== p[k]) patch[k] = ch[k];
      });
      if (Object.keys(patch).length) calls.push(api.put(`/products/${p.id}`, patch));
      return { ...p, ...ch };
    });
    prodsRef.current = next;
    setProds(next);
    try {
      await Promise.all(calls);
    } catch (e) {
      toast.error(errText(e, 'No se pudo guardar el cambio'));
      await reload();
    }
  }

  async function patchCats(changes: Record<number, Partial<Cat>>) {
    const calls: Promise<unknown>[] = [];
    const next = catsRef.current.map((c) => {
      const ch = changes[c.id];
      if (!ch) return c;
      const patch: Record<string, unknown> = {};
      (['parentId', 'sortOrder', 'visibility'] as const).forEach((k) => {
        if (ch[k] !== undefined && ch[k] !== c[k]) patch[k] = ch[k];
      });
      if (Object.keys(patch).length) calls.push(api.put(`/categories/${c.id}`, patch));
      return { ...c, ...ch };
    });
    catsRef.current = next;
    setCats(next);
    try {
      await Promise.all(calls);
    } catch (e) {
      toast.error(errText(e, 'No se pudo guardar el cambio'));
      await reload();
    }
  }

  function before<T extends { id: number }>(list: T[], changes: Record<number, Partial<T>>): Record<number, Partial<T>> {
    const out: Record<number, Partial<T>> = {};
    list.forEach((x) => {
      const ch = changes[x.id];
      if (!ch) return;
      const o: Partial<T> = {};
      (Object.keys(ch) as (keyof T)[]).forEach((k) => (o[k] = x[k]));
      out[x.id] = o;
    });
    return out;
  }

  function undoProds(msg: string, changes: Record<number, Partial<Prod>>) {
    const prev = before(prodsRef.current, changes);
    patchProds(changes);
    toast(msg, { action: { label: 'Deshacer', onClick: () => patchProds(prev) } });
  }

  function undoCats(msg: string, changes: Record<number, Partial<Cat>>) {
    const prev = before(catsRef.current, changes);
    patchCats(changes);
    toast(msg, { action: { label: 'Deshacer', onClick: () => patchCats(prev) } });
  }

  /* ---------- Acciones de producto ---------- */
  function setStatus(ids: number[], s: Status) {
    const ch: Record<number, Partial<Prod>> = {};
    ids.forEach((id) => (ch[id] = statusPatch(s)));
    const one = s === 'v' ? 'visible' : s === 'o' ? 'oculto' : 'agotado';
    undoProds(ids.length === 1 ? `Producto ${one}` : `${ids.length} productos: ${one}`, ch);
  }

  function moveProds(ids: number[], to: number) {
    const dest = catName(to);
    const ch: Record<number, Partial<Prod>> = {};
    ids.filter((id) => prodsRef.current.find((p) => p.id === id)?.categoryId !== to).forEach((id) => (ch[id] = { categoryId: to }));
    const n = Object.keys(ch).length;
    if (!n) return;
    undoProds(`${n} ${n === 1 ? 'producto movido' : 'productos movidos'} a ${dest}`, ch);
    setSel(new Set());
  }

  async function removeProds(ids: number[]) {
    const gone = prodsRef.current.filter((p) => ids.includes(p.id));
    setProds((l) => l.filter((p) => !ids.includes(p.id)));
    setSel(new Set());
    try {
      await Promise.all(ids.map((id) => api.del(`/products/${id}`)));
    } catch (e) {
      toast.error(errText(e, 'No se pudo eliminar'));
    }
    await reload();
    toast(`${gone.length} ${gone.length === 1 ? 'producto enviado' : 'productos enviados'} a la papelera`, {
      action: {
        label: 'Deshacer',
        onClick: async () => {
          await Promise.all(ids.map((id) => api.post(`/products/${id}/restore`, {}).catch(() => null)));
          await reload();
        },
      },
    });
  }

  async function duplicate(p: Prod) {
    try {
      await api.post(`/products/${p.id}/duplicate`, {});
      await reload();
      toast.success(`“${p.name}” duplicado`);
    } catch (e) {
      toast.error(errText(e, 'No se pudo duplicar el producto'));
    }
  }

  async function toggleCombo(p: Prod) {
    const to = p.type === 'COMBO' ? 'SINGLE' : 'COMBO';
    try {
      await api.put(`/products/${p.id}`, { type: to });
      await reload();
      toast(to === 'COMBO' ? `“${p.name}” ahora es un combo` : `“${p.name}” vuelve a ser un producto único`, {
        action: { label: 'Deshacer', onClick: async () => { await api.put(`/products/${p.id}`, { type: p.type }); await reload(); } },
      });
    } catch (e) {
      toast.error(errText(e, 'No se pudo cambiar el tipo'));
    }
  }

  async function quickAdd() {
    const name = qName.trim();
    if (!name) {
      qNameRef.current?.focus();
      return;
    }
    if (!selCat) return;
    const value = parseInt(qPrice.replace(/\D/g, ''), 10) || 0;
    const max = prodsRef.current.filter((p) => p.categoryId === selCat.id).reduce((m, p) => Math.max(m, p.sortOrder), -1);
    try {
      await api.post('/products', { categoryId: selCat.id, name, visibility: 'VISIBLE', sortOrder: max + 1, prices: [{ name: '', value }] });
      setQName('');
      setQPrice('');
      await reload();
      toast.success(`“${name}” agregado`);
      qNameRef.current?.focus();
    } catch (e) {
      toast.error(errText(e, 'No se pudo crear el producto'));
    }
  }

  /* ---------- Arrastrar productos ---------- */
  function dropOnRow(e: React.DragEvent<HTMLElement>, dst: Prod) {
    const d = drag.current;
    setOverProd(null);
    setDragProd(null);
    if (!d || d.type !== 'prod' || d.id === dst.id) return;
    e.preventDefault();
    const r = e.currentTarget.getBoundingClientRect();
    const after = e.clientY >= r.top + r.height / 2;
    const all = prodsRef.current;
    const src = all.find((p) => p.id === d.id);
    if (!src) return;
    const list = all.filter((p) => p.categoryId === dst.categoryId && p.id !== src.id).sort(bySort);
    list.splice(list.findIndex((p) => p.id === dst.id) + (after ? 1 : 0), 0, src);
    const ch: Record<number, Partial<Prod>> = {};
    list.forEach((p, i) => {
      const c: Partial<Prod> = {};
      if (p.sortOrder !== i) c.sortOrder = i;
      if (p.id === src.id && p.categoryId !== dst.categoryId) c.categoryId = dst.categoryId;
      if (Object.keys(c).length) ch[p.id] = c;
    });
    setSort('manual');
    drag.current = null;
    if (Object.keys(ch).length) undoProds(src.categoryId !== dst.categoryId ? `Movido a ${catName(dst.categoryId)}` : 'Orden actualizado', ch);
  }

  function dropProdsOnCat(catId: number) {
    const d = drag.current;
    if (!d || d.type !== 'prod') return;
    setDragProd(null);
    setOverProd(null);
    moveProds(sel.has(d.id) ? Array.from(sel) : [d.id], catId);
  }

  /* ---------- Arrastrar categorías ---------- */
  function dropCat(srcId: number, targetId: number, zone: Zone) {
    const all = catsRef.current;
    const src = all.find((c) => c.id === srcId);
    const tgt = all.find((c) => c.id === targetId);
    if (!src || !tgt || zone === 'bad') return;
    const siblingsOf = (pid: number | null) => all.filter((c) => (c.parentId ?? null) === pid && c.id !== src.id).sort(bySort);
    let parent: number | null;
    let list: Cat[];
    if (zone === 'nest') {
      parent = tgt.id;
      list = [...siblingsOf(tgt.id), src];
    } else {
      parent = tgt.parentId ?? null;
      list = siblingsOf(parent);
      list.splice(list.findIndex((c) => c.id === tgt.id) + (zone === 'after' ? 1 : 0), 0, src);
    }
    const ch: Record<number, Partial<Cat>> = {};
    list.forEach((c, i) => {
      const x: Partial<Cat> = {};
      if (c.sortOrder !== i) x.sortOrder = i;
      if (c.id === src.id && (src.parentId ?? null) !== parent) x.parentId = parent;
      if (Object.keys(x).length) ch[c.id] = x;
    });
    const msg = zone === 'nest' ? `“${src.name}” ahora es subcategoría de “${tgt.name}”` : src.parentId && !parent ? `“${src.name}” ahora es categoría principal` : 'Categoría reordenada';
    setSelCatId(src.id);
    if (Object.keys(ch).length) undoCats(msg, ch);
  }

  /* ---------- Categoría ---------- */
  async function trashCategory(c: Cat) {
    if (!window.confirm(`¿Mover “${c.name}” a la papelera? Sus subcategorías y productos se moverán con ella y podrás restaurarlos.`)) return;
    try {
      await api.del(`/categories/${c.id}`);
      await reload();
      toast(`Categoría “${c.name}” enviada a la papelera`, {
        action: { label: 'Deshacer', onClick: async () => { await api.post(`/categories/${c.id}/restore`, {}).catch(() => null); await reload(); } },
      });
    } catch (e) {
      toast.error(errText(e, 'No se pudo eliminar la categoría'));
    }
  }

  async function restoreCat(c: Cat) {
    try {
      await api.post(`/categories/${c.id}/restore`, {});
      await reload();
      toast.success(`“${c.name}” restaurada`);
    } catch (e) {
      toast.error(errText(e, 'No se pudo restaurar la categoría'));
    }
  }

  async function purgeCat(c: Cat) {
    if (!window.confirm(`¿Eliminar “${c.name}” definitivamente? Se borrarán también sus productos. No se puede deshacer.`)) return;
    try {
      await api.del(`/categories/${c.id}/permanent`);
      await reload();
    } catch (e) {
      toast.error(errText(e, 'No se pudo eliminar la categoría'));
    }
  }

  async function restoreProd(p: Prod) {
    try {
      await api.post(`/products/${p.id}/restore`, {});
      await reload();
      toast.success(`“${p.name}” restaurado`);
    } catch (e) {
      toast.error(errText(e, 'No se pudo restaurar el producto'));
    }
  }

  async function purgeProd(p: Prod) {
    if (!window.confirm(`¿Eliminar “${p.name}” definitivamente? No se puede deshacer.`)) return;
    try {
      await api.del(`/products/${p.id}/permanent`);
      await reload();
    } catch (e) {
      toast.error(errText(e, 'No se pudo eliminar el producto'));
    }
  }

  async function togglePublished() {
    if (!menu) return;
    const visibility = menu.visibility === 'VISIBLE' ? 'HIDDEN' : 'VISIBLE';
    setMenu({ ...menu, visibility });
    try {
      await api.put(`/menus/${menu.id}`, { visibility });
      toast(visibility === 'VISIBLE' ? 'Carta publicada' : 'Carta pasada a borrador');
    } catch (e) {
      setMenu(menu);
      toast.error(errText(e, 'No se pudo cambiar el estado de la carta'));
    }
  }

  function selectCat(id: number) {
    setSelCatId(id);
    setSel(new Set());
    setQ('');
    setQuick(false);
  }

  function openPresentations(p: Prod) {
    const prices = p.prices?.length ? [...p.prices] : [];
    setProdForm({ product: { ...p, prices: [...prices, { name: '', value: 0 }] }, categoryId: p.categoryId });
    toast('Agrega el nombre y precio de cada presentación (por ejemplo Individual, Para compartir).');
  }

  /* ---------- Render ---------- */
  if (loading) return <p className="py-10 text-[#5B6670]">Cargando…</p>;

  const published = menu?.visibility === 'VISIBLE';
  const previewHref = restSlug && page ? `/${restSlug}/${page.slug}/menu/${menuId}` : null;
  const trashCount = tCats.length + tProds.length;
  const selIds = Array.from(sel).filter((id) => prods.some((p) => p.id === id));

  const rowFor = (p: Prod) => (
    <ProductRow
      key={p.id}
      p={p}
      cats={flatCats}
      selected={sel.has(p.id)}
      dragging={dragProd === p.id}
      overPos={overProd?.id === p.id ? overProd.pos : null}
      onSelect={(c) => setSel((s) => { const n = new Set(s); if (c) n.add(p.id); else n.delete(p.id); return n; })}
      onStatus={(s) => statusOf(p) !== s && setStatus([p.id], s)}
      onEdit={() => setProdForm({ product: p, categoryId: p.categoryId })}
      onDuplicate={() => duplicate(p)}
      onMove={(c) => moveProds([p.id], c)}
      onCopied={() => toast.success(`“${p.name}” copiado`)}
      onPresentations={() => openPresentations(p)}
      onToggleCombo={() => toggleCombo(p)}
      onDelete={() => removeProds([p.id])}
      onError={(m) => toast.error(m)}
      dragHandlers={{
        onDragStart: (e) => {
          drag.current = { type: 'prod', id: p.id };
          setDragProd(p.id);
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', 'prod');
        },
        onDragEnd: () => {
          drag.current = null;
          setDragProd(null);
          setOverProd(null);
        },
        onDragOver: (e) => {
          const d = drag.current;
          if (!d || d.type !== 'prod' || d.id === p.id) return;
          e.preventDefault();
          const r = e.currentTarget.getBoundingClientRect();
          const pos = e.clientY < r.top + r.height / 2 ? 'top' : 'bottom';
          if (overProd?.id !== p.id || overProd.pos !== pos) setOverProd({ id: p.id, pos });
        },
        onDrop: (e) => dropOnRow(e, p),
      }}
    />
  );

  return (
    <div>
      {error && (
        <p role="alert" className="mb-4 rounded-[8px] border border-[#F4C7C3] bg-[#FDECEA] px-3.5 py-2.5 text-[13px] text-[#B42318]">
          {error}
        </p>
      )}

      {/* Cabecera */}
      <section className={`${CARD} mb-4 p-4 sm:px-5 sm:py-[18px]`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <nav aria-label="Ruta" className="flex flex-wrap items-center gap-1.5 text-[13px] text-[#5B6670]">
              <a href="/admin/pages" className="text-[#0B2D45] hover:underline">Sedes</a>
              <span className="opacity-50">›</span>
              {page ? <a href={`/admin/pages/${page.id}`} className="text-[#0B2D45] hover:underline">{page.name}</a> : <span>…</span>}
              <span className="opacity-50">›</span>
              <span>{menu?.name ?? 'Carta'}</span>
            </nav>
            <h1 className="mt-1.5 break-words">{menu?.name ?? 'Carta'}</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#E4DFD3] bg-white py-1 pl-1.5 pr-3">
              <button
                type="button"
                role="switch"
                aria-checked={published}
                aria-label="Carta publicada"
                onClick={togglePublished}
                className={`relative h-5 w-[34px] rounded-full transition-colors ${published ? 'bg-[#0B3B2E]' : 'bg-[#C9CED3]'}`}
              >
                <span className={`absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${published ? 'translate-x-[14px]' : ''}`} />
              </button>
              <span className={`rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${published ? 'bg-[#E3F1EA] text-[#0B3B2E]' : 'bg-[#ECEEF0] text-[#4B5560]'}`}>
                {published ? 'Publicada' : 'Borrador'}
              </span>
            </span>
            <button type="button" onClick={() => setTrashOpen(true)} className="btn btn-secondary">
              <ITrash width={15} height={15} /> Papelera
              <span className="rounded-full bg-[#ECEEF0] px-2 text-[12px] font-semibold text-[#4B5560]">{trashCount}</span>
            </button>
            {previewHref ? (
              <a href={previewHref} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">
                <IEye width={15} height={15} /> Vista previa
              </a>
            ) : (
              <button type="button" disabled className="btn btn-secondary">
                <IEye width={15} height={15} /> Vista previa
              </button>
            )}
            <a href={`/admin/menus/${menuId}`} className="btn btn-secondary">
              <ICog width={15} height={15} /> Configurar carta
            </a>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
          {[
            ['Categorías', cats.length],
            ['Productos', prods.length],
            ['Visibles', visibleCount],
          ].map(([l, n]) => (
            <div key={l as string} className="rounded-[8px] border border-[#E4DFD3] bg-[#F8F5EE] px-2.5 py-2 sm:px-3.5 sm:py-2.5">
              <span className="text-[12px] text-[#5B6670]">{l}</span>
              <b className="block text-[24px] font-semibold leading-[1.1] text-[#0B2D45] sm:text-[26px]">{n}</b>
            </div>
          ))}
        </div>
      </section>

      <div className="grid items-start gap-4 md:grid-cols-[224px_minmax(0,1fr)] lg:grid-cols-[272px_minmax(0,1fr)]">
        <CategoryPanel
          cats={cats}
          prods={prods}
          selId={selCatId}
          drag={drag}
          onSelect={selectCat}
          onNew={() => setCatForm({ category: null })}
          onDropCat={dropCat}
          onDropProds={dropProdsOnCat}
        />

        <section aria-label="Productos" className={`${CARD} min-w-0`}>
          {/* Selector móvil */}
          <div className="px-4 pt-3 md:hidden">
            <label htmlFor="catsel" className="mb-1 block text-[13px] font-semibold text-[#0B2D45]">Categoría</label>
            <select id="catsel" value={selCatId ?? ''} onChange={(e) => selectCat(Number(e.target.value))} className="input !mb-0 font-semibold">
              {flatCats.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.parentId ? '— ' : ''}
                  {c.name} ({countIn(c)})
                </option>
              ))}
            </select>
            <button type="button" onClick={() => setCatForm({ category: null })} className="btn btn-secondary btn-sm mt-2">
              <IPlus width={14} height={14} /> Nueva categoría
            </button>
          </div>

          {!selCat ? (
            <div className="px-4 py-12 text-center text-[#5B6670]">
              <h3 className="font-serif-display text-[24px] font-bold text-[#0B2D45]">Esta carta no tiene categorías</h3>
              <p className="mb-4">Crea la primera para empezar a cargar productos.</p>
              <button type="button" onClick={() => setCatForm({ category: null })} className="btn btn-primary">
                <IPlus width={15} height={15} /> Nueva categoría
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4DFD3] px-4 py-3.5">
                <h2 className="flex min-w-0 flex-wrap items-center gap-2.5 font-serif-display text-[28px] font-bold leading-tight text-[#0B2D45]">
                  <span className="break-words">{selCat.name}</span>
                  <span className="rounded-full bg-[#ECEEF0] px-2.5 py-0.5 font-sans text-[12px] font-semibold text-[#4B5560]">{totalHere} {totalHere === 1 ? 'producto' : 'productos'}</span>
                  {selCat.visibility !== 'VISIBLE' && <span className="rounded-full bg-[#ECEEF0] px-2.5 py-0.5 font-sans text-[12px] font-semibold text-[#4B5560]">Oculta</span>}
                </h2>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setCatForm({ category: selCat })}>
                    <ICog width={14} height={14} /> Configurar categoría
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => undoCats(selCat.visibility === 'VISIBLE' ? `“${selCat.name}” oculta` : `“${selCat.name}” visible`, { [selCat.id]: { visibility: selCat.visibility === 'VISIBLE' ? 'HIDDEN' : 'VISIBLE' } })}
                  >
                    <IEye width={14} height={14} /> {selCat.visibility === 'VISIBLE' ? 'Ocultar' : 'Mostrar'}
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" aria-label="Enviar categoría a la papelera" title="Enviar categoría a la papelera" onClick={() => trashCategory(selCat)}>
                    <ITrash width={14} height={14} />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 px-4 py-3">
                <div className="relative min-w-[160px] flex-1 max-md:basis-full">
                  <ISearch className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#8D9590]" width={15} height={15} />
                  <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar producto" aria-label="Buscar producto" className="input !mb-0 !pl-8" />
                </div>
                <div role="group" aria-label="Filtrar por estado" className="inline-flex overflow-hidden rounded-[8px] border border-[#E4DFD3] bg-white">
                  {FILTERS.map((f) => (
                    <button
                      key={f.k}
                      type="button"
                      aria-pressed={filter === f.k}
                      onClick={() => setFilter(f.k)}
                      className={`min-h-[34px] border-r border-[#E4DFD3] px-2.5 text-[13px] last:border-r-0 ${filter === f.k ? f.on : 'text-[#5B6670] hover:bg-[#F8F5EE]'}`}
                    >
                      {f.l}
                    </button>
                  ))}
                </div>
                <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Ordenar" className={SELECT}>
                  <option value="manual">Orden manual</option>
                  <option value="name">Nombre A–Z</option>
                  <option value="price">Precio ↑</option>
                </select>
                <ZeusPriceSync menuId={menuId} onDone={() => { void reload(); }} />
                <a href="/admin/products/import" className="btn btn-secondary" title="Subir productos desde un archivo Excel (.xlsx) o CSV">
                  Importar productos
                </a>
                <button type="button" className="btn btn-primary" onClick={() => { setQuick(true); setTimeout(() => qNameRef.current?.focus(), 0); }}>
                  <IPlus width={15} height={15} /> Nuevo producto
                </button>
              </div>

              {selIds.length > 0 && (
                <div role="toolbar" aria-label="Acciones masivas" className="mx-4 mb-3 flex flex-wrap items-center gap-2 rounded-[8px] bg-[#0B2D45] px-3 py-2 text-white">
                  <b className="mr-2">{selIds.length} {selIds.length > 1 ? 'seleccionados' : 'seleccionado'}</b>
                  {(['v', 'o', 'a'] as Status[]).map((s) => (
                    <button key={s} type="button" onClick={() => setStatus(selIds, s)} className="btn btn-sm !border-white/25 !bg-white/10 !text-white hover:!bg-white/20">
                      {s === 'v' ? 'Mostrar' : s === 'o' ? 'Ocultar' : 'Agotado'}
                    </button>
                  ))}
                  <select
                    aria-label="Mover a otra categoría"
                    value=""
                    onChange={(e) => e.target.value && moveProds(selIds, Number(e.target.value))}
                    className="rounded-[8px] border border-white/25 bg-white/10 px-2 py-1 text-[13px] text-white"
                  >
                    <option value="" className="text-[#1F2933]">Mover a…</option>
                    {flatCats.map((c) => (
                      <option key={c.id} value={c.id} className="text-[#1F2933]">{c.parentId ? '— ' : ''}{c.name}</option>
                    ))}
                  </select>
                  <button type="button" onClick={() => removeProds(selIds)} className="btn btn-sm !border-white/25 !bg-white/10 !text-white hover:!bg-white/20">
                    <ITrash width={14} height={14} /> Eliminar
                  </button>
                  <button type="button" onClick={() => setSel(new Set())} className="btn btn-sm ml-auto !text-white hover:!bg-white/10">Cancelar</button>
                </div>
              )}

              <div className="grid gap-2 px-3 pb-4 sm:px-4">
                {quick && (
                  <div className="grid grid-cols-[minmax(0,1fr)_100px] gap-2 rounded-[8px] border border-dashed border-[#C9A85C] bg-[#FFFCF3] p-2.5 sm:grid-cols-[minmax(0,1fr)_130px_auto_auto]">
                    <input
                      ref={qNameRef}
                      value={qName}
                      onChange={(e) => setQName(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && quickAdd()}
                      maxLength={40}
                      placeholder="Nombre del producto"
                      aria-label="Nombre"
                      className="input !mb-0"
                    />
                    <input
                      value={qPrice}
                      onChange={(e) => setQPrice(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && quickAdd()}
                      inputMode="numeric"
                      placeholder="Precio"
                      aria-label="Precio"
                      className="input !mb-0"
                    />
                    <button type="button" className="btn btn-primary" onClick={quickAdd}>Agregar</button>
                    <button type="button" className="btn btn-secondary" onClick={() => setQuick(false)}>Cerrar</button>
                  </div>
                )}
                {own.map(rowFor)}
                {groups.map((g) => (
                  <div key={g.k.id} className="grid gap-2">
                    <h3 className="mt-3 text-[12px] font-semibold uppercase tracking-[0.14em] text-[#5B6670]">
                      {g.k.name} · {g.all.length}
                    </h3>
                    {g.list.length ? g.list.map(rowFor) : <p className="text-[13px] text-[#5B6670]">{g.all.length ? 'Nada coincide.' : 'Sin productos en esta subcategoría.'}</p>}
                  </div>
                ))}
                {!own.length && !groups.length && (
                  <div className="px-4 py-10 text-center text-[#5B6670]">
                    <h3 className="font-serif-display text-[24px] font-bold text-[#0B2D45]">{ownAll.length ? 'Nada coincide' : 'Categoría vacía'}</h3>
                    <p>{ownAll.length ? 'Prueba con otro filtro o búsqueda.' : 'Agrega el primer producto con “Nuevo producto”.'}</p>
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </div>

      {trashOpen && (
        <TrashDrawer
          prods={tProds}
          cats={tCats}
          catName={catName}
          onClose={() => setTrashOpen(false)}
          onRestoreProd={restoreProd}
          onRestoreCat={restoreCat}
          onPurgeProd={purgeProd}
          onPurgeCat={purgeCat}
        />
      )}

      {catForm && (
        <CategoryForm
          menuId={menuId}
          category={catForm.category as never}
          onSave={async () => {
            setCatForm(null);
            await reload();
          }}
          onCancel={() => setCatForm(null)}
        />
      )}

      {prodForm && (
        <ProductForm
          product={prodForm.product as never}
          categoryId={prodForm.categoryId}
          onSave={async () => {
            setProdForm(null);
            await reload();
          }}
          onCancel={() => setProdForm(null)}
        />
      )}
    </div>
  );
}
