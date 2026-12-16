import { redirect } from 'next/navigation';

/** Los productos ahora se gestionan dentro de cada carta (sede > carta). */
export default function ProductsRedirect() {
  redirect('/admin/pages');
}
