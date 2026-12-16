'use client';

import { useEffect } from 'react';
import { IClose } from './icons';
import type { Cat, Prod } from './types';

interface Props {
  prods: Prod[];
  cats: Cat[];
  catName: (id: number) => string;
  onClose: () => void;
  onRestoreProd: (p: Prod) => void;
  onRestoreCat: (c: Cat) => void;
  onPurgeProd: (p: Prod) => void;
  onPurgeCat: (c: Cat) => void;
}

export function TrashDrawer({ prods, cats, catName, onClose, onRestoreProd, onRestoreCat, onPurgeProd, onPurgeCat }: Props) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [onClose]);

  const empty = !prods.length && !cats.length;
  const restore = 'btn btn-secondary btn-sm';
  const purge = 'btn btn-secondary btn-sm !border-[#F4C7C3] !text-[#A3281C]';

  return (
    <>
      <div className="fixed inset-0 z-40 bg-[#0B2D45]/40" onClick={onClose} aria-hidden="true" />
      <aside role="dialog" aria-modal="true" aria-labelledby="trash-title" className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[460px] flex-col bg-white shadow-[-8px_0_32px_rgba(11,45,69,.2)]">
        <div className="flex items-center justify-between border-b border-[#E4DFD3] px-5 py-4">
          <div>
            <h2 id="trash-title" className="font-serif-display text-[26px] font-bold text-[#0B2D45]">Papelera</h2>
            <p className="text-[13px] text-[#5B6670]">Lo eliminado no se muestra a tus clientes. Puedes restaurarlo.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar papelera" className="grid h-9 w-9 place-items-center rounded-[8px] text-[#5B6670] hover:bg-[#F8F5EE]">
            <IClose />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {empty && <p className="py-10 text-center text-[14px] text-[#5B6670]">La papelera está vacía.</p>}
          {cats.length > 0 && (
            <section className="mb-5">
              <h3 className="mb-2 text-[12px] font-semibold uppercase tracking-[0.14em] text-[#5B6670]">Categorías</h3>
              <div className="grid gap-2">
                {cats.map((c) => (
                  <div key={c.id} className="rounded-[8px] border border-[#E4DFD3] bg-[#F8F5EE] p-3">
                    <p className="font-serif-display text-[18px] font-bold text-[#0B2D45]">{c.name}</p>
                    <p className="mb-2 text-[12px] text-[#5B6670]">{c.parentId ? 'Subcategoría' : 'Categoría'} · se restaura con sus productos</p>
                    <div className="flex gap-2">
                      <button type="button" className={restore} onClick={() => onRestoreCat(c)}>Restaurar</button>
                      <button type="button" className={purge} onClick={() => onPurgeCat(c)}>Eliminar definitivamente</button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
          {prods.length > 0 && (
            <section>
              <h3 className="mb-2 text-[12px] font-semibold uppercase tracking-[0.14em] text-[#5B6670]">Productos</h3>
              <div className="grid gap-2">
                {prods.map((p) => (
                  <div key={p.id} className="rounded-[8px] border border-[#E4DFD3] bg-[#F8F5EE] p-3">
                    <p className="font-serif-display text-[18px] font-bold text-[#0B2D45]">{p.name}</p>
                    <p className="mb-2 text-[12px] text-[#5B6670]">En {catName(p.categoryId)}</p>
                    <div className="flex gap-2">
                      <button type="button" className={restore} onClick={() => onRestoreProd(p)}>Restaurar</button>
                      <button type="button" className={purge} onClick={() => onPurgeProd(p)}>Eliminar definitivamente</button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </aside>
    </>
  );
}
