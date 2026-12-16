'use client';

import { useParams } from 'next/navigation';
import { AdminLayout } from '@/components/admin-layout';
import { CartaWorkspace } from '@/components/workspace/carta-workspace';

/** Espacio de trabajo de la carta: categorías a la izquierda, productos al centro. */
export default function CategoriesPage() {
  const params = useParams();
  const id = Number(params.id);
  return (
    <AdminLayout active="menus">
      <CartaWorkspace key={id} menuId={id} />
    </AdminLayout>
  );
}
