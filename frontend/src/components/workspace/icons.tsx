import type { SVGProps } from 'react';

function Ico({ d, ...p }: { d: string } & SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>
      <path d={d} />
    </svg>
  );
}

export const IPlus = (p: SVGProps<SVGSVGElement>) => <Ico d="M12 5v14M5 12h14" {...p} />;
export const ISearch = (p: SVGProps<SVGSVGElement>) => <Ico d="M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4" {...p} />;
export const IGrip = (p: SVGProps<SVGSVGElement>) => <Ico d="M9 6h.01M9 12h.01M9 18h.01M15 6h.01M15 12h.01M15 18h.01" strokeWidth={3} {...p} />;
export const IChev = (p: SVGProps<SVGSVGElement>) => <Ico d="M9 6l6 6-6 6" {...p} />;
export const ITrash = (p: SVGProps<SVGSVGElement>) => <Ico d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" {...p} />;
export const IEye = (p: SVGProps<SVGSVGElement>) => <Ico d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z" {...p} />;
export const ICopy = (p: SVGProps<SVGSVGElement>) => <Ico d="M9 9h10v11H9zM5 15V4h10" {...p} />;
export const IEdit = (p: SVGProps<SVGSVGElement>) => <Ico d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4" {...p} />;
export const IMore = (p: SVGProps<SVGSVGElement>) => <Ico d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth={3} {...p} />;
export const ICog = (p: SVGProps<SVGSVGElement>) => <Ico d="M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 13a7.5 7.5 0 000-2l2-1.5-2-3.4-2.3.9a7.5 7.5 0 00-1.7-1L15 3h-4l-.4 3a7.5 7.5 0 00-1.7 1l-2.3-.9-2 3.4 2 1.5a7.5 7.5 0 000 2l-2 1.5 2 3.4 2.3-.9a7.5 7.5 0 001.7 1l.4 3h4l.4-3a7.5 7.5 0 001.7-1l2.3.9 2-3.4z" {...p} />;
export const IMove = (p: SVGProps<SVGSVGElement>) => <Ico d="M5 9l-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M12 2v20" {...p} />;
export const ICopyTo = (p: SVGProps<SVGSVGElement>) => <Ico d="M9 9h11v11H9zM5 15H4V4h11v1" {...p} />;
export const ILayers = (p: SVGProps<SVGSVGElement>) => <Ico d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5" {...p} />;
export const IClock = (p: SVGProps<SVGSVGElement>) => <Ico d="M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2" {...p} />;
export const ICombo = (p: SVGProps<SVGSVGElement>) => <Ico d="M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8" {...p} />;
export const IClose = (p: SVGProps<SVGSVGElement>) => <Ico d="M6 6l12 12M18 6L6 18" {...p} />;
