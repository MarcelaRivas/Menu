'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { api } from '@/lib/api';
import { AdminLayout } from '@/components/admin-layout';

/** Antigua pantalla de productos de una categoría: lleva al espacio de trabajo de su carta. */
export default function CategoryRedirect() {
  const params = useParams();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    api
      .get<{ id: number; menuId: number }>(`/categories/${params.id}`)
      .then((c) => window.location.replace(`/admin/menus/${c.menuId}/categories?cat=${c.id}`))
      .catch(() => setFailed(true));
  }, [params.id]);

  return (
    <AdminLayout active="menus">
      {failed ? (
        <p className="text-[#5B6670]">
          No se encontró la categoría. <a href="/admin/pages" className="text-[#0B2D45] underline">Ir a las sedes</a>
        </p>
      ) : (
        <p className="text-[#5B6670]">Abriendo la carta…</p>
      )}
    </AdminLayout>
  );
}
