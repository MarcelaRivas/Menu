'use client';

import { useMemo, useState, type MutableRefObject } from 'react';
import { IChev, IGrip, IPlus, ISearch } from './icons';
import { bySort, statusOf, type Cat, type Prod } from './types';

export type DragState = { type: 'cat' | 'prod'; id: number } | null;
export type Zone = 'before' | 'after' | 'nest' | 'bad';

const TIP0 = 'Arrastra para ordenar. Suelta en el centro de otra para hacerla su subcategoría.';

interface Props {
  cats: Cat[];
  prods: Prod[];
  selId: number | null;
  drag: MutableRefObject<DragState>;
  onSelect: (id: number) => void;
  onNew: () => void;
  onDropCat: (srcId: number, targetId: number, zone: Zone) => void;
  onDropProds: (catId: number) => void;
}

export function CategoryPanel({ cats, prods, selId, drag, onSelect, onNew, onDropCat, onDropProds }: Props) {
  const [q, setQ] = useState('');
  const [collapsed, setCollapsed] = useState<Set<number>>(new Set());
  const [mark, setMark] = useState<{ id: number; zone: Zone | 'drop' } | null>(null);
  const [tip, setTip] = useState<{ text: string; bad: boolean } | null>(null);

  const kidsOf = useMemo(() => {
    const m = new Map<number, Cat[]>();
    cats.forEach((c) => {
      if (c.parentId) m.set(c.parentId, [...(m.get(c.parentId) ?? []), c]);
    });
    m.forEach((l) => l.sort(bySort));
    return m;
  }, [cats]);
  const roots = useMemo(() => cats.filter((c) => !c.parentId).sort(bySort), [cats]);
  const byId = useMemo(() => new Map(cats.map((c) => [c.id, c])), [cats]);

  const prodsOf = (c: Cat) => {
    const ids = new Set([c.id, ...(kidsOf.get(c.id) ?? []).map((k) => k.id)]);
    return prods.filter((p) => ids.has(p.categoryId));
  };

  function zoneFor(target: Cat, e: React.DragEvent<HTMLElement>): Zone {
    const src = drag.current ? byId.get(drag.current.id) : null;
    const r = e.currentTarget.getBoundingClientRect();
    const t = (e.clientY - r.top) / r.height;
    const srcHasKids = !!src && (kidsOf.get(src.id)?.length ?? 0) > 0;
    if (t < 0.28 || t > 0.72) {
      if (target.parentId && srcHasKids) return 'bad';
      return t < 0.28 ? 'before' : 'after';
    }
    if (srcHasKids || target.parentId) return 'bad';
    return 'nest';
  }

  function clear() {
    setMark(null);
    setTip(null);
  }

  function over(e: React.DragEvent<HTMLElement>, c: Cat) {
    const d = drag.current;
    if (!d) return;
    if (d.type === 'prod') {
      e.preventDefault();
      setMark({ id: c.id, zone: 'drop' });
      setTip({ text: `Soltar para mover a “${c.name}”`, bad: false });
      return;
    }
    if (d.id === c.id) return;
    const z = zoneFor(c, e);
    setMark({ id: c.id, zone: z });
    const src = byId.get(d.id);
    const srcHasKids = !!src && (kidsOf.get(src.id)?.length ?? 0) > 0;
    const text =
      z === 'nest'
        ? `Soltar para convertirla en subcategoría de “${c.name}”`
        : z === 'bad'
          ? srcHasKids
            ? 'No se puede: tiene subcategorías'
            : 'Solo se permite un nivel de subcategorías'
          : `Soltar para ubicarla ${c.parentId ? `dentro de “${byId.get(c.parentId)?.name}”` : 'como categoría principal'} (${z === 'before' ? 'antes' : 'después'} de “${c.name}”)`;
    setTip({ text, bad: z === 'bad' });
    if (z !== 'bad') e.preventDefault();
  }

  function drop(e: React.DragEvent<HTMLElement>, c: Cat) {
    const d = drag.current;
    if (!d) return;
    e.preventDefault();
    if (d.type === 'prod') {
      onDropProds(c.id);
    } else if (d.id !== c.id) {
      const z = zoneFor(c, e);
      if (z !== 'bad') onDropCat(d.id, c.id, z);
    }
    drag.current = null;
    clear();
  }

  const ql = q.trim().toLowerCase();

  function row(c: Cat, hasKids: boolean) {
    const list = prodsOf(c);
    const n = list.length;
    const warn = list.some((p) => statusOf(p) === 'a');
    const hidden = c.visibility !== 'VISIBLE';
    const isSub = !!c.parentId;
    const m = mark?.id === c.id ? mark.zone : null;
    const cls = [
      'relative flex items-center gap-1 rounded-[8px] border py-2 pl-1 pr-2 transition-colors',
      isSub ? 'ml-[22px]' : '',
      c.id === selId ? 'border-[#D5DEE5] bg-[#E8EDF1]' : 'border-transparent hover:bg-[#F8F5EE]',
      m === 'drop' ? '!border-[#C9A85C] !bg-[#F4EACB]' : '',
      m === 'before' ? 'shadow-[0_-3px_0_#0B2D45]' : '',
      m === 'after' ? 'shadow-[0_3px_0_#0B2D45]' : '',
      m === 'nest' ? '!border-[#C9A85C] !bg-[#F4EACB] shadow-[inset_0_0_0_2px_#C9A85C]' : '',
      m === 'bad' ? '!bg-[#FBE9E7] shadow-[inset_0_0_0_2px_#E4A39B] cursor-not-allowed' : '',
    ].join(' ');
    return (
      <div
        key={c.id}
        draggable
        data-cat={c.id}
        aria-current={c.id === selId}
        className={cls}
        onDragStart={(e) => {
          drag.current = { type: 'cat', id: c.id };
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', 'cat');
        }}
        onDragEnd={() => {
          drag.current = null;
          clear();
        }}
        onDragOver={(e) => over(e, c)}
        onDragLeave={() => mark?.id === c.id && setMark(null)}
        onDrop={(e) => drop(e, c)}
      >
        <span className="grid w-4 flex-none cursor-grab place-items-center text-[#A5ACB3]" title="Arrastra para reordenar">
          <IGrip width={14} height={14} />
        </span>
        {hasKids ? (
          <button
            type="button"
            aria-expanded={!collapsed.has(c.id)}
            aria-label={`Mostrar subcategorías de ${c.name}`}
            onClick={() =>
              setCollapsed((s) => {
                const nx = new Set(s);
                if (nx.has(c.id)) nx.delete(c.id);
                else nx.add(c.id);
                return nx;
              })
            }
            className="grid h-[22px] w-[22px] place-items-center rounded-[6px] text-[#5B6670] hover:bg-[#E4DFD3]"
          >
            <IChev width={12} height={12} className={collapsed.has(c.id) ? '' : 'rotate-90'} />
          </button>
        ) : isSub ? null : (
          <span className="w-[22px] flex-none" />
        )}
        <button type="button" onClick={() => onSelect(c.id)} className="min-w-0 flex-1 text-left">
          <span className="block truncate text-[14px] font-semibold leading-tight text-[#1F2933]">{c.name}</span>
          <span className="block text-[12px] leading-tight text-[#5B6670]">
            {n} {n === 1 ? 'producto' : 'productos'}
            {hidden ? ' · oculta' : ''}
          </span>
        </button>
        <span
          title={hidden ? 'Categoría oculta' : warn ? 'Tiene productos agotados' : 'Visible'}
          className={`h-2 w-2 flex-none rounded-full ${hidden ? 'bg-[#9AA3AB]' : warn ? 'bg-[#D68A1C]' : 'bg-[#0B3B2E]'}`}
        />
      </div>
    );
  }

  const rows: React.ReactNode[] = [];
  roots.forEach((k) => {
    const ks = kidsOf.get(k.id) ?? [];
    const match = k.name.toLowerCase().includes(ql) || ks.some((s) => s.name.toLowerCase().includes(ql));
    if (ql && !match) return;
    rows.push(row(k, ks.length > 0));
    if (ks.length && (ql || !collapsed.has(k.id))) ks.forEach((s) => rows.push(row(s, false)));
  });

  return (
    <aside
      aria-label="Categorías"
      className="sticky top-4 hidden max-h-[calc(100vh-96px)] flex-col overflow-hidden rounded-[12px] border border-[#E4DFD3] bg-white shadow-[0_1px_2px_rgba(11,45,69,.06)] md:flex"
    >
      <div className="flex items-center justify-between px-3.5 pb-2 pt-3.5">
        <h2 className="font-serif-display text-[22px] font-bold text-[#0B2D45]">Categorías</h2>
        <button type="button" onClick={onNew} aria-label="Nueva categoría" className="grid h-8 w-8 place-items-center rounded-[8px] text-[#0B2D45] hover:bg-[#F8F5EE]">
          <IPlus />
        </button>
      </div>
      <div className="px-3 pb-2">
        <div className="relative">
          <ISearch className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#8D9590]" width={15} height={15} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar categoría" aria-label="Buscar categoría" className="input !mb-0 !pl-8" />
        </div>
        <p role="status" className={`mt-2 min-h-[32px] text-[12px] leading-snug ${tip ? (tip.bad ? 'font-semibold text-[#A3281C]' : 'font-semibold text-[#0B2D45]') : 'text-[#5B6670]'}`}>
          {tip ? tip.text : TIP0}
        </p>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2 pt-1" data-testid="cat-list">
        {rows.length ? rows : <p className="p-3 text-[13px] text-[#5B6670]">{cats.length ? `Sin resultados para “${q}”.` : 'Aún no hay categorías.'}</p>}
      </div>
      <div className="border-t border-[#E4DFD3] px-3 pb-3 pt-2">
        <button type="button" onClick={onNew} className="btn btn-secondary w-full">
          <IPlus width={15} height={15} /> Nueva categoría
        </button>
      </div>
    </aside>
  );
}
