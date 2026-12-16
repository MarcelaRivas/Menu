import { redirect } from 'next/navigation';

/** Las categorías ahora se gestionan dentro de cada carta (sede > carta). */
export default function CategoriesRedirect() {
  redirect('/admin/pages');
}
