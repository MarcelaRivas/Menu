'use client';

import { useEffect, useRef } from 'react';

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/**
 * Panel lateral que entra desde la derecha con fondo oscurecido.
 * Cierra con Esc o clic en el fondo (vía onClose), atrapa el foco y devuelve
 * el foco al elemento que lo abrió.
 */
export function Drawer({
  width,
  labelledBy,
  onClose,
  children,
}: {
  width: number;
  labelledBy: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    const first = panel?.querySelector<HTMLElement>('input:not([type="file"]),textarea');
    (first ?? panel)?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        // Si hay un menú de ayuda abierto, Toggle lo cierra por su cuenta.
        e.stopPropagation();
        closeRef.current();
        return;
      }
      if (e.key !== 'Tab' || !panel) return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null);
      if (!items.length) return;
      const a = items[0];
      const b = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === a || !panel.contains(active))) {
        e.preventDefault();
        b.focus();
      } else if (!e.shiftKey && (active === b || !panel.contains(active))) {
        e.preventDefault();
        a.focus();
      }
    }
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      prev?.focus?.();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <style>{`
        @keyframes drawer-in { from { transform: translateX(100%); } to { transform: translateX(0); } }
        @keyframes drawer-fade { from { opacity: 0; } to { opacity: 1; } }
        @media (prefers-reduced-motion: reduce) { .drawer-panel, .drawer-backdrop { animation: none !important; } }
      `}</style>
      <div
        className="drawer-backdrop absolute inset-0 bg-[#0B2D45]/45"
        style={{ animation: 'drawer-fade .2s ease-out' }}
        onMouseDown={onClose}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        className="drawer-panel relative flex h-full w-full flex-col bg-[#FBFAF6] shadow-[-12px_0_32px_rgba(11,45,69,0.18)] outline-none"
        style={{ maxWidth: width, animation: 'drawer-in .24s cubic-bezier(.2,.8,.2,1)' }}
      >
        {children}
      </div>
    </div>
  );
}

/** Aviso en línea al cerrar con cambios sin guardar. */
export function DiscardNotice({ onKeep, onDiscard }: { onKeep: () => void; onDiscard: () => void }) {
  return (
    <div role="alertdialog" aria-label="Cambios sin guardar" className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[#E4DFD3] bg-[#F4F2EC] px-3 py-2 text-[13px] text-[#0B2D45]">
      <span>Tiene cambios sin guardar</span>
      <span className="flex gap-2">
        <button type="button" onClick={onKeep} className="rounded-[6px] bg-[#0B2D45] px-3 py-1 text-[12px] font-medium text-white hover:opacity-90">
          Seguir editando
        </button>
        <button type="button" onClick={onDiscard} className="rounded-[6px] border border-[#E4DFD3] bg-white px-3 py-1 text-[12px] font-medium text-[#B42318] hover:bg-[#FDECEA]">
          Descartar
        </button>
      </span>
    </div>
  );
}

export const DRAWER_CLOSE_ICON = (
  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
    <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);
