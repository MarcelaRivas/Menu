'use client';

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { Drawer } from '@/components/drawer';

type Status = 'CHANGED' | 'SAME' | 'NOT_FOUND' | 'ERROR';
interface Item {
  productId: number; productName: string; menuName: string; priceId: number; priceName: string;
  code: string; oldValue: number; newValue: number | null; status: Status; message?: string;
}
interface Preview { items: Item[]; summary: Record<Status | 'total', number> }

const money = (n: number) => '$' + n.toLocaleString('es-CO', { maximumFractionDigits: 2 });

/**
 * Botón "Actualizar precios": consulta Zeus por el código de cada precio, muestra
 * los cambios en un panel y solo guarda al confirmar.
 * Sin menuId actualiza todas las cartas.
 */
export function ZeusPriceSync({ menuId, label = 'Actualizar precios', onDone }: { menuId?: number; label?: string; onDone?: () => void }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [data, setData] = useState<Preview | null>(null);
  const [error, setError] = useState('');

  async function start() {
    setOpen(true); setLoading(true); setData(null); setError('');
    try {
      setData(await api.post<Preview>('/zeus/prices/preview', menuId ? { menuId } : {}));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo consultar Zeus');
    } finally {
      setLoading(false);
    }
  }

  async function apply() {
    if (!data) return;
    const changes = data.items.filter((i) => i.status === 'CHANGED' && i.newValue !== null).map((i) => ({ priceId: i.priceId, value: i.newValue as number }));
    setSaving(true);
    try {
      const r = await api.post<{ updated: number; products: number }>('/zeus/prices/apply', { changes });
      toast.success(`${r.updated} precios actualizados en ${r.products} productos`);
      setOpen(false);
      onDone?.();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'No se pudieron guardar los precios');
    } finally {
      setSaving(false);
    }
  }

  const changed = data?.items.filter((i) => i.status === 'CHANGED') ?? [];
  const problems = data?.items.filter((i) => i.status === 'NOT_FOUND' || i.status === 'ERROR') ?? [];

  return (
    <>
      <button type="button" className="btn btn-secondary" onClick={start} title="Consulta los precios actuales en Zeus para los productos con código">
        {label}
      </button>
      {open && createPortal(
        <Drawer width={640} labelledBy="zeus-title" onClose={() => !saving && setOpen(false)}>
          <div className="flex items-center justify-between border-b border-[#E4DFD3] px-5 py-4">
            <h2 id="zeus-title" className="font-serif-display text-[22px] font-semibold text-[#0B2D45]">Actualizar precios desde Zeus</h2>
            <button type="button" className="btn btn-secondary" onClick={() => setOpen(false)} disabled={saving}>Cerrar</button>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4">
            {loading && <p className="text-[14px] text-[#6F7772]">Consultando Zeus… puede tardar unos segundos según la cantidad de productos con código.</p>}
            {error && <p role="alert" className="rounded-[8px] border border-red-200 bg-red-50 px-3 py-2 text-[14px] text-red-700">{error}</p>}

            {data && data.summary.total === 0 && (
              <p className="text-[14px] text-[#6F7772]">No hay precios con código para consultar. Agrega el código en cada precio del producto.</p>
            )}

            {data && data.summary.total > 0 && (
              <>
                <p className="mb-3 text-[14px] text-[#17201C]">
                  <b>{data.summary.CHANGED}</b> con cambio · {data.summary.SAME} sin cambio · {data.summary.NOT_FOUND + data.summary.ERROR} con problemas
                </p>

                {changed.length > 0 && (
                  <ul className="mb-5 divide-y divide-[#E4DFD3] rounded-[10px] border border-[#E4DFD3] bg-white">
                    {changed.map((i) => (
                      <li key={i.priceId} className="flex items-center justify-between gap-3 px-3 py-2.5 text-[14px]">
                        <span className="min-w-0">
                          <span className="block truncate font-medium text-[#17201C]">{i.productName}{i.priceName ? ` · ${i.priceName}` : ''}</span>
                          <span className="block truncate text-[12px] text-[#6F7772]">{i.menuName} · {i.code}</span>
                        </span>
                        <span className="flex-shrink-0 whitespace-nowrap">
                          <span className="text-[#6F7772] line-through">{money(i.oldValue)}</span>
                          <span className="mx-1.5 text-[#C9A85C]">→</span>
                          <b className="text-[#0B2D45]">{money(i.newValue as number)}</b>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}

                {problems.length > 0 && (
                  <>
                    <h3 className="mb-2 text-[13px] font-semibold text-[#17201C]">No se pudieron actualizar</h3>
                    <ul className="divide-y divide-[#E4DFD3] rounded-[10px] border border-[#E4DFD3] bg-white">
                      {problems.map((i) => (
                        <li key={i.priceId} className="px-3 py-2.5 text-[13px]">
                          <span className="font-medium text-[#17201C]">{i.productName}{i.priceName ? ` · ${i.priceName}` : ''}</span>
                          <span className="text-[#6F7772]"> · {i.code} — {i.message}</span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-[#E4DFD3] px-5 py-3">
            <button type="button" className="btn btn-secondary" onClick={() => setOpen(false)} disabled={saving}>Cancelar</button>
            <button type="button" className="btn btn-primary" onClick={apply} disabled={saving || loading || changed.length === 0}>
              {saving ? 'Guardando…' : `Aplicar ${changed.length} cambios`}
            </button>
          </div>
        </Drawer>,
        document.body,
      )}
    </>
  );
}
