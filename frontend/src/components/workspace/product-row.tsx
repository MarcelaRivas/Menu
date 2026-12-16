'use client';

import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { mediaUrl } from '@/lib/media';
import { ICombo, ICopy, ICopyTo, IClock, IEdit, IGrip, ILayers, IMore, IMove, ITrash } from './icons';
import { errText, firstPrice, money, statusOf, STATUS_LABEL, type Cat, type Prod, type Status } from './types';

interface RowProps {
  p: Prod;
  cats: Cat[];
  selected: boolean;
  dragging: boolean;
  overPos: 'top' | 'bottom' | null;
  onSelect: (checked: boolean) => void;
  onStatus: (s: Status) => void;
  onEdit: () => void;
  onDuplicate: () => void;
  onMove: (catId: number) => void;
  onCopied: () => void;
  onPresentations: () => void;
  onToggleCombo: () => void;
  onDelete: () => void;
  onError: (m: string) => void;
  dragHandlers: {
    onDragStart: (e: React.DragEvent<HTMLElement>) => void;
    onDragEnd: () => void;
    onDragOver: (e: React.DragEvent<HTMLElement>) => void;
    onDrop: (e: React.DragEvent<HTMLElement>) => void;
  };
}

const SEG_ON: Record<Status, string> = {
  v: 'bg-[#E3F1EA] font-semibold text-[#0B3B2E]',
  o: 'bg-[#ECEEF0] font-semibold text-[#4B5560]',
  a: 'bg-[#FBE9E7] font-semibold text-[#A3281C]',
};

function Plate() {
  return (
    <svg viewBox="0 0 24 24" width={26} height={26} fill="none" stroke="currentColor" strokeWidth={1.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="13" r="7" />
      <circle cx="12" cy="13" r="3.6" />
      <path d="M3 4v5a2 2 0 002 2M5 4v16M21 4c-2 1-3 3-3 6h3v10" />
    </svg>
  );
}

function Badge({ children, tone, title }: { children: React.ReactNode; tone: 'gold' | 'blue' | 'navy'; title?: string }) {
  const t = { gold: 'bg-[#F4EACB] text-[#6E5517]', blue: 'bg-[#DCE9F6] text-[#123F6B]', navy: 'bg-[#E8EDF1] text-[#0B2D45]' }[tone];
  return (
    <span title={title} className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${t}`}>
      {children}
    </span>
  );
}

export function ProductRow(props: RowProps) {
  const { p, selected, dragging, overPos, onSelect, onStatus, onEdit, onDuplicate, dragHandlers } = props;
  const st = statusOf(p);
  const img = p.productMedia?.[0]?.media?.url;
  const cls = [
    'relative grid items-center gap-x-3 gap-y-2 rounded-[8px] border p-2.5 pr-3 transition-colors',
    'grid-cols-[auto_48px_minmax(0,1fr)] md:grid-cols-[auto_auto_48px_minmax(0,1fr)_auto] lg:grid-cols-[auto_auto_56px_minmax(0,1fr)_auto_auto]',
    selected ? 'border-[#9DB6C9] bg-[#F1F5F8]' : st !== 'v' ? 'border-[#E4DFD3] bg-[#FAFAF8] hover:border-[#CFC7B2]' : 'border-[#E4DFD3] bg-white hover:border-[#CFC7B2]',
    dragging ? 'opacity-40' : '',
    overPos === 'top' ? 'shadow-[0_-2px_0_#0B2D45]' : '',
    overPos === 'bottom' ? 'shadow-[0_2px_0_#0B2D45]' : '',
  ].join(' ');

  return (
    <div draggable data-prod={p.id} className={cls} {...dragHandlers}>
      <span className="hidden w-[18px] cursor-grab place-items-center text-[#A5ACB3] md:grid" title="Arrastra para reordenar o moverlo a otra categoría">
        <IGrip width={14} height={14} />
      </span>
      <input
        type="checkbox"
        checked={selected}
        onChange={(e) => onSelect(e.target.checked)}
        aria-label={`Seleccionar ${p.name}`}
        className="h-[18px] w-[18px] accent-[#0B2D45]"
      />
      <div className={`grid h-12 w-12 place-items-center overflow-hidden rounded-[8px] bg-gradient-to-br from-[#F8F5EE] to-[#E9E2D0] text-[#8D8670] lg:h-14 lg:w-14 ${st !== 'v' ? 'opacity-60' : ''}`}>
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={mediaUrl(img)} alt="" className="h-full w-full object-cover" />
        ) : (
          <Plate />
        )}
      </div>
      <div className="min-w-0 pr-16 md:pr-0">
        <div className={`font-serif-display text-[19px] font-bold leading-tight text-[#0B2D45] ${st !== 'v' ? 'opacity-60' : ''}`}>{p.name}</div>
        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[13px] text-[#5B6670]">
          <span className="font-serif-display text-[17px] font-bold [font-variant-numeric:lining-nums_tabular-nums] text-[#1F2933]">{p.hidePrices ? 'Precio oculto' : money(firstPrice(p))}</span>
          {p.prices?.length > 1 && <Badge tone="navy">{p.prices.length} precios</Badge>}
          {p.type === 'COMBO' && <Badge tone="gold">Combo</Badge>}
          {p.recommended && <Badge tone="gold">Recomendado</Badge>}
          {p.isNew && <Badge tone="blue">Nuevo</Badge>}
        </div>
      </div>
      <div
        role="group"
        aria-label={`Estado de ${p.name}`}
        className="col-span-full inline-flex justify-self-stretch overflow-hidden rounded-[8px] border border-[#E4DFD3] bg-white md:col-span-3 md:col-start-3 md:row-start-2 md:justify-self-start lg:col-span-1 lg:col-start-5 lg:row-start-1"
      >
        {(['v', 'o', 'a'] as Status[]).map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={st === s}
            onClick={() => onStatus(s)}
            className={`min-h-[38px] flex-1 border-r border-[#E4DFD3] px-2.5 text-[13px] last:border-r-0 md:min-h-[30px] ${st === s ? SEG_ON[s] : 'bg-transparent text-[#5B6670] hover:bg-[#F8F5EE]'}`}
          >
            {STATUS_LABEL[s]}
          </button>
        ))}
      </div>
      <div className="absolute right-1.5 top-1.5 flex gap-0.5 md:static md:col-start-5 md:row-start-1 lg:col-start-6">
        <IconBtn label="Duplicar" onClick={onDuplicate} className="hidden md:grid">
          <ICopy />
        </IconBtn>
        <IconBtn label="Editar" onClick={onEdit}>
          <IEdit />
        </IconBtn>
        <RowMenu {...props} />
      </div>
    </div>
  );
}

function IconBtn({ label, onClick, children, className = 'grid', ...rest }: { label: string; onClick: () => void; children: React.ReactNode; className?: string } & React.AriaAttributes) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`${className} h-9 w-9 place-items-center rounded-[8px] text-[#5B6670] hover:bg-[#F8F5EE] hover:text-[#0B2D45] md:h-8 md:w-8`}
      {...rest}
    >
      {children}
    </button>
  );
}

interface CatRef {
  id: number;
  name: string;
  menuId: number;
  parentId: number | null;
}

function RowMenu({ p, cats, onMove, onCopied, onPresentations, onToggleCombo, onDelete, onError }: RowProps) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<'root' | 'move' | 'copy'>('root');
  const [all, setAll] = useState<{ cats: CatRef[]; menus: { id: number; name: string }[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  function close() {
    setOpen(false);
    setView('root');
  }

  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) close();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('mousedown', down);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('mousedown', down);
      document.removeEventListener('keydown', key);
    };
  }, [open]);

  async function openCopy() {
    setView('copy');
    if (all) return;
    try {
      const [cs, ms] = await Promise.all([api.get<CatRef[]>('/categories'), api.get<{ id: number; name: string }[]>('/menus')]);
      setAll({ cats: cs, menus: ms });
    } catch (e) {
      onError(errText(e, 'No se pudieron cargar las categorías'));
      setView('root');
    }
  }

  async function copyTo(categoryId: number) {
    setBusy(true);
    try {
      await api.post(`/products/${p.id}/copy`, { categoryId });
      close();
      onCopied();
    } catch (e) {
      onError(errText(e, 'No se pudo copiar el producto'));
    } finally {
      setBusy(false);
    }
  }

  const item = 'flex w-full items-center gap-2 rounded-[6px] px-2.5 py-2 text-left text-[14px] text-[#1F2933] hover:bg-[#F8F5EE] disabled:cursor-not-allowed disabled:text-[#A5ACB3] disabled:hover:bg-transparent';
  const ico = 'flex-none text-[#5B6670]';
  const others = cats.filter((c) => c.id !== p.categoryId);

  return (
    <div ref={ref} className="relative">
      <IconBtn label="Más acciones" onClick={() => (open ? close() : setOpen(true))} aria-haspopup="menu" aria-expanded={open}>
        <IMore />
      </IconBtn>
      {open && (
        <div role="menu" className="absolute right-0 top-10 z-30 max-h-[70vh] min-w-[236px] overflow-y-auto rounded-[8px] border border-[#E4DFD3] bg-white p-1 shadow-[0_8px_24px_rgba(11,45,69,.18)]">
          {view === 'root' && (
            <>
              <button type="button" role="menuitem" className={item} onClick={() => setView('move')}>
                <IMove className={ico} /> Mover a…
              </button>
              <button type="button" role="menuitem" className={item} onClick={openCopy}>
                <ICopyTo className={ico} /> Copiar a…
              </button>
              <hr className="my-1 border-[#E4DFD3]" />
              <div className="px-2.5 pb-0.5 pt-1.5 text-[11px] uppercase tracking-[0.1em] text-[#5B6670]">Configuración</div>
              <button type="button" role="menuitem" className={item} onClick={() => { close(); onPresentations(); }}>
                <ILayers className={ico} /> Agregar presentaciones
              </button>
              <button type="button" role="menuitem" className={item} disabled title="Próximamente: el backend aún no guarda programaciones de visibilidad">
                <IClock className={ico} /> Programar visibilidad
                <span className="ml-auto text-[11px] text-[#8D9590]">Próximamente</span>
              </button>
              <button type="button" role="menuitem" className={item} onClick={() => { close(); onToggleCombo(); }}>
                <ICombo className={ico} /> {p.type === 'COMBO' ? 'Volver producto único' : 'Volver combo'}
              </button>
              <hr className="my-1 border-[#E4DFD3]" />
              <button type="button" role="menuitem" className={`${item} !text-[#A3281C]`} onClick={() => { close(); onDelete(); }}>
                <ITrash className="flex-none text-[#A3281C]" /> Eliminar
              </button>
            </>
          )}
          {view === 'move' && (
            <>
              <button type="button" className={`${item} border-b border-[#E4DFD3] font-semibold text-[#0B2D45]`} onClick={() => setView('root')}>
                ← Mover a…
              </button>
              {others.length ? (
                others.map((c) => (
                  <button key={c.id} type="button" role="menuitem" className={item} onClick={() => { close(); onMove(c.id); }}>
                    {c.parentId ? '— ' : ''}
                    {c.name}
                  </button>
                ))
              ) : (
                <p className="px-2.5 py-2 text-[13px] text-[#5B6670]">No hay otras categorías.</p>
              )}
            </>
          )}
          {view === 'copy' && (
            <>
              <button type="button" className={`${item} border-b border-[#E4DFD3] font-semibold text-[#0B2D45]`} onClick={() => setView('root')}>
                ← Copiar a…
              </button>
              {!all ? (
                <p className="px-2.5 py-2 text-[13px] text-[#5B6670]">Cargando…</p>
              ) : (
                all.menus
                  .map((m) => ({ m, items: all.cats.filter((c) => c.menuId === m.id) }))
                  .filter((g) => g.items.length)
                  .map((g) => (
                    <div key={g.m.id}>
                      <p className="px-2.5 pb-0.5 pt-2 text-[11px] uppercase tracking-[0.1em] text-[#5B6670]">{g.m.name}</p>
                      {g.items.map((c) => (
                        <button key={c.id} type="button" role="menuitem" disabled={busy} className={item} onClick={() => copyTo(c.id)}>
                          {c.parentId ? '— ' : ''}
                          {c.name}
                        </button>
                      ))}
                    </div>
                  ))
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
