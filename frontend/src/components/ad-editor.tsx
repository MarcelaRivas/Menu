'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { API_ORIGIN, mediaUrl, uploadImage } from '@/lib/media';
import { RichTextEditor } from './rich-text-editor';
import { Toggle } from './toggle';
import { AdContent, type PublicAd } from './public-ads-modal';

export type AdKind = 'STORY' | 'LINK' | 'SUBSCRIBE' | 'PRODUCT';

export interface AdConfig {
  mediaMode?: 'imagen' | 'video';
  textEnabled?: boolean;
  url?: string;
  buttonText?: string;
  buttonFont?: string;
  buttonFontSize?: number;
  buttonTextColor?: string;
  buttonColor?: string;
  formLabel?: string;
  formTitle?: string;
  formFields?: string[];
  menuId?: number | null;
  productId?: number | null;
  showAfterSeconds?: number;
}

export interface AdPublished {
  id: number;
  pageId: number;
  sortOrder: number;
  showAfterSeconds: number;
}

export interface AdValues {
  id?: number;
  name: string | null;
  type: AdKind;
  mediaId: number | null;
  mediaUrl?: string | null;
  videoUrl: string | null;
  text: string | null;
  config: AdConfig | null;
  startsAt: string | null;
  endsAt: string | null;
  active?: boolean;
  publishedAds?: AdPublished[];
}

export interface AdSavePayload {
  name: string | null;
  type: AdKind;
  mediaId: number | null;
  videoUrl: string | null;
  text: string | null;
  config: AdConfig;
  startsAt: string | null;
  endsAt: string | null;
  active: boolean;
  /** Sedes donde debe quedar publicado (la página que guarda sincroniza las publicaciones). */
  sedeIds: number[];
}

interface Props {
  initial: AdValues | null;
  heading: string;
  /** Nombre mostrado en la ruta de navegación. */
  crumb: string;
  onSave: (payload: AdSavePayload) => Promise<void>;
  onDelete?: () => Promise<void>;
  onCancel: () => void;
  headerExtra?: React.ReactNode;
}

const TYPES: { key: AdKind; label: string; description: string; icon: React.ReactNode }[] = [
  {
    key: 'STORY',
    label: 'Historia',
    description: 'Imagen y texto',
    icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M5 15l4-4 4 4 3-3 3 3" /></svg>,
  },
  {
    key: 'LINK',
    label: 'Enlace',
    description: 'Botón a una web',
    icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1" /></svg>,
  },
  {
    key: 'SUBSCRIBE',
    label: 'Suscríbete',
    description: 'Lista VIP de clientes',
    icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></svg>,
  },
  {
    key: 'PRODUCT',
    label: 'Producto',
    description: 'Destaca un plato',
    icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="6.5" /><circle cx="12" cy="12" r="3.2" /></svg>,
  },
];

const FIELD_OPTIONS = ['Nombre', 'Correo', 'Teléfono', 'Fecha de nacimiento'];
const FONTS = ['Inter', 'Roboto', 'Playfair Display', 'Lora', 'Open Sans', 'Crimson Pro'];
const BTN_DEFAULT = '#0B2D45';
const SECTION_TITLE = 'block text-[13px] font-semibold text-[#0B2D45] mb-2';
const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const ERR = 'mt-1 text-[12px] text-[#A3281C]';

function dateInput(iso: string | null): string {
  return iso ? iso.slice(0, 10) : '';
}

function validUrl(v: string): boolean {
  try {
    const u = new URL(v.trim());
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

interface Sede { id: number; name: string; active: boolean }
interface ProductOpt { id: number; name: string; description?: string; prices?: { name: string; value: unknown }[] }

export function AdEditor({ initial, heading, crumb, onSave, onDelete, onCancel, headerExtra }: Props) {
  const [name, setName] = useState(initial?.name ?? '');
  const [type, setType] = useState<AdKind>(initial?.type ?? 'STORY');
  const [mediaId, setMediaId] = useState<number | null>(initial?.mediaId ?? null);
  const [preview, setPreview] = useState<string | null>(initial?.mediaUrl ?? null);
  const [videoUrl, setVideoUrl] = useState(initial?.videoUrl ?? '');
  const [text, setText] = useState(initial?.text ?? '');
  const [config, setConfig] = useState<AdConfig>(initial?.config ?? {});
  const [startsAt, setStartsAt] = useState(dateInput(initial?.startsAt ?? null) || new Date().toISOString().slice(0, 10));
  const [endsAt, setEndsAt] = useState(dateInput(initial?.endsAt ?? null));
  const [active, setActive] = useState(initial?.active ?? true);
  const [sedeIds, setSedeIds] = useState<number[]>(initial?.publishedAds?.map((p) => p.pageId) ?? []);
  const [sedes, setSedes] = useState<Sede[]>([]);
  const [menus, setMenus] = useState<{ id: number; name: string }[]>([]);
  const [products, setProducts] = useState<ProductOpt[]>([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [tried, setTried] = useState(false);
  const [askDelete, setAskDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const mode = config.mediaMode ?? 'imagen';
  const set = (patch: Partial<AdConfig>) => setConfig((c) => ({ ...c, ...patch }));

  // Sedes, cartas y productos.
  useEffect(() => {
    api.get<Sede[]>('/pages').then((s) => setSedes(s.filter((x) => x.active || sedeIds.includes(x.id)))).catch(() => setSedes([]));
    api.get<{ id: number; name: string }[]>('/menus').then(setMenus).catch(() => setMenus([]));
    api.get<ProductOpt[]>('/products').then(setProducts).catch(() => setProducts([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Vista previa de la imagen guardada.
  useEffect(() => {
    if (!mediaId || preview) return;
    let cancelled = false;
    api.get<{ url: string }>(`/media/${mediaId}`).then((m) => { if (!cancelled) setPreview(mediaUrl(m.url)); }).catch(() => {});
    return () => { cancelled = true; };
  }, [mediaId, preview]);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const media = await uploadImage(file);
      setMediaId(media.id);
      setPreview(mediaUrl(media.url));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo subir la imagen');
    } finally {
      setUploading(false);
    }
  }

  function removeImage() {
    setMediaId(null);
    setPreview(null);
  }

  // Validación en línea (se muestra tras el primer intento de guardar).
  const errors = useMemo(() => {
    const e: Record<string, string> = {};
    if (!name.trim()) e.name = 'Escriba un nombre para reconocerlo.';
    if (type === 'LINK') {
      if (!config.url?.trim()) e.url = 'Escriba el enlace del anuncio.';
      else if (!validUrl(config.url)) e.url = 'El enlace debe empezar por http:// o https://.';
    }
    if (type === 'SUBSCRIBE' && !(config.formLabel ?? '').trim() && !(config.formTitle ?? '').trim()) e.title = 'Escriba una etiqueta o un título para el formulario.';
    if (type === 'PRODUCT' && !config.productId) e.product = 'Elija el producto que quiere destacar.';
    if (mode === 'video' && videoUrl.trim() && !validUrl(videoUrl)) e.video = 'El enlace del video no es válido.';
    if (active && sedeIds.length === 0) e.sedes = 'Elija al menos una sede o pause el anuncio.';
    if (startsAt && endsAt && endsAt < startsAt) e.end = 'La fecha fin no puede ser anterior a la fecha inicio.';
    return e;
  }, [name, type, config.url, config.formLabel, config.formTitle, config.productId, mode, videoUrl, active, sedeIds, startsAt, endsAt]);

  const show = (k: string) => (tried ? errors[k] : undefined);

  async function save() {
    setError('');
    setTried(true);
    if (Object.keys(errors).length) return;
    setSaving(true);
    try {
      await onSave({
        name: name.trim() || null,
        type,
        mediaId: mode === 'imagen' ? mediaId : null,
        videoUrl: mode === 'video' ? videoUrl.trim() || null : null,
        text: type === 'STORY' ? (config.textEnabled ? text || null : null) : text || null,
        config: { ...config, mediaMode: mode },
        startsAt: startsAt ? new Date(startsAt).toISOString() : null,
        endsAt: endsAt ? new Date(endsAt).toISOString() : null,
        active,
        sedeIds,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar el anuncio');
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!onDelete) return;
    setDeleting(true);
    try {
      await onDelete();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo eliminar el anuncio');
      setAskDelete(false);
    } finally {
      setDeleting(false);
    }
  }

  function toggleSede(id: number) {
    setSedeIds((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }

  const colorInput = (label: string, value: string | undefined, fallback: string, onChange: (v: string) => void) => (
    <div>
      <span className="mb-1.5 block text-[12px] text-[#5B6670]">{label}</span>
      <div className="flex items-center gap-2">
        <label className="relative h-9 w-9 flex-shrink-0 cursor-pointer overflow-hidden rounded-[8px] border border-[#E4DFD3]">
          <span className="absolute inset-0" style={{ backgroundColor: HEX_RE.test(value ?? '') ? value : fallback }} aria-hidden="true" />
          <input type="color" aria-label={label} value={HEX_RE.test(value ?? '') ? value : fallback} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
        </label>
        <input aria-label={`${label}: código`} value={value ?? fallback} onChange={(e) => onChange(e.target.value)} className="input min-w-0 flex-1" />
      </div>
    </div>
  );

  const fontSelect = (label: string, value: string | undefined, onChange: (v: string) => void) => (
    <div>
      <span className="mb-1.5 block text-[12px] text-[#5B6670]">{label}</span>
      <select aria-label={label} value={value ?? 'Inter'} onChange={(e) => onChange(e.target.value)} className="input">
        {FONTS.map((f) => <option key={f}>{f}</option>)}
      </select>
    </div>
  );

  // Datos para la vista previa en vivo (misma pieza que ve el cliente).
  const previewProduct = products.find((p) => p.id === config.productId);
  const previewAd: PublicAd = {
    id: 0,
    type,
    name: name || null,
    text: type === 'STORY' ? (config.textEnabled ? text || null : null) : text || null,
    imageUrl: mode === 'imagen' && preview ? (preview.startsWith(API_ORIGIN) ? preview.slice(API_ORIGIN.length) : preview) : null,
    videoUrl: mode === 'video' ? videoUrl || null : null,
    showAfterSeconds: config.showAfterSeconds ?? 0,
    config: { ...config, mediaMode: mode, buttonColor: config.buttonColor ?? BTN_DEFAULT },
    product: previewProduct
      ? { id: previewProduct.id, name: previewProduct.name, description: previewProduct.description ?? '', prices: previewProduct.prices ?? [] }
      : null,
  };
  const secs = config.showAfterSeconds ?? 0;
  const isEmpty = !previewAd.imageUrl && !previewAd.videoUrl && !previewAd.text && !(type === 'LINK' && config.url) && !(type === 'SUBSCRIBE') && !(type === 'PRODUCT' && previewProduct);

  const invalid = (k: string) => (show(k) ? '!border-[#A3281C]' : '');

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <nav aria-label="Ruta" className="mb-1 text-[13px] text-[#5B6670]">
            <button type="button" onClick={onCancel} className="hover:text-[#0B2D45] hover:underline">Anuncios</button>
            <span className="mx-1.5" aria-hidden="true">›</span>
            <span className="truncate">{crumb}</span>
          </nav>
          <h1>{heading}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {headerExtra}
          <button type="button" onClick={onCancel} className="btn btn-secondary">Cancelar</button>
          <button type="button" onClick={save} disabled={saving || uploading} className="btn btn-primary">
            {saving ? 'Guardando…' : 'Guardar anuncio'}
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="mb-4 rounded-[8px] border border-[#F4C7C3] bg-[#FDECEA] px-3.5 py-2.5 text-[13px] text-[#A3281C]">{error}</p>
      )}

      <div className="grid items-start gap-5 min-[1100px]:grid-cols-[minmax(0,1fr)_380px]">
        <div className="grid gap-5 rounded-[12px] border border-[#E4DFD3] bg-white p-4 sm:p-5">
          {/* Tipo */}
          <div role="group" aria-label="Tipo de anuncio">
            <span className={SECTION_TITLE}>Tipo de anuncio</span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {TYPES.map((t) => {
                const selected = type === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setType(t.key)}
                    className={`grid justify-items-center gap-1 rounded-[8px] border px-2 py-2.5 text-center font-semibold text-[#0B2D45] transition-colors ${
                      selected ? 'border-[#0B2D45] bg-[#F1F5F8] shadow-[inset_0_0_0_1px_#0B2D45]' : 'border-[#E4DFD3] bg-white hover:bg-[#F8F5EE]'
                    }`}
                  >
                    {t.icon}
                    <span className="text-[13px]">{t.label}</span>
                    <span className="text-[11.5px] font-normal leading-tight text-[#5B6670]">{t.description}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Nombre */}
          <div>
            <label htmlFor="ad-name" className={SECTION_TITLE}>Nombre interno</label>
            <input id="ad-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} className={`input ${invalid('name')}`} placeholder="Para reconocerlo en la lista" aria-invalid={!!show('name')} />
            {show('name') ? <p className={ERR}>{show('name')}</p> : <p className="mt-1 text-[12px] text-[#5B6670]">No lo ve el cliente.</p>}
          </div>

          {/* Imagen / video */}
          <div>
            <span className={SECTION_TITLE}>Imagen / Video</span>
            <div className="mb-3 grid grid-cols-2 overflow-hidden rounded-[8px] border border-[#E4DFD3]">
              {(['imagen', 'video'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={mode === m}
                  onClick={() => set({ mediaMode: m })}
                  className={`py-2 text-[13px] font-medium transition-colors ${mode === m ? 'bg-[#0B2D45] text-white' : 'bg-[#F8F5EE] text-[#5B6670]'}`}
                >
                  {m === 'imagen' ? 'Imagen' : 'Video de YouTube'}
                </button>
              ))}
            </div>

            {mode === 'imagen' ? (
              <div>
                <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label="Subir imagen del anuncio" onChange={onFile} />
                {preview ? (
                  <div className="flex items-center gap-3">
                    <img src={preview} alt="Imagen del anuncio" className="h-20 w-20 rounded-[8px] border border-[#E4DFD3] object-cover" />
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className="btn btn-secondary btn-sm">{uploading ? 'Subiendo…' : 'Cambiar imagen'}</button>
                      <a href={preview} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm">Ver</a>
                      <button type="button" onClick={removeImage} className="btn btn-ghost btn-sm !text-[#A3281C]">Quitar</button>
                    </div>
                  </div>
                ) : (
                  <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className="flex w-full items-center justify-center gap-2 rounded-[8px] border border-dashed border-[#C9BFA6] bg-[#F8F5EE] py-5 text-[13px] text-[#5B6670] transition-colors hover:bg-[#F4F2EC]">
                    <svg width="18" height="18" viewBox="0 0 22 22" fill="none" aria-hidden="true"><path d="M11 3v16M3 11h16" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>
                    {uploading ? 'Subiendo…' : 'Subir imagen'}
                  </button>
                )}
                <p className="mt-2 text-[12px] text-[#5B6670]">JPG, PNG o WebP, hasta 2 MB. Recomendado 1080 x 1920 px.</p>
              </div>
            ) : (
              <div>
                <label htmlFor="ad-video" className="label">Enlace de YouTube</label>
                <input id="ad-video" value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" className={`input ${invalid('video')}`} />
                {show('video') && <p className={ERR}>{show('video')}</p>}
              </div>
            )}
          </div>

          {/* Campos según el tipo */}
          {type === 'STORY' && (
            <div className="rounded-[8px] border border-[#E4DFD3] p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold text-[#0B2D45]">Texto</p>
                  <p className="mt-0.5 text-[12px] text-[#5B6670]">Un título o mensaje para su anuncio. Si incluye una imagen, el texto aparecerá debajo.</p>
                </div>
                <Toggle label="Mostrar texto" checked={!!config.textEnabled} onChange={(v) => set({ textEnabled: v })} hideLabel />
              </div>
              {config.textEnabled && (
                <div className="mt-3">
                  <RichTextEditor value={text} onChange={setText} maxLength={500} label="Texto del anuncio" />
                </div>
              )}
            </div>
          )}

          {type === 'LINK' && (
            <div className="grid gap-4 rounded-[8px] border border-[#E4DFD3] p-4">
              <div>
                <p className="text-[13px] font-semibold text-[#0B2D45]">Enlace</p>
                <p className="mt-0.5 text-[12px] text-[#5B6670]">Envía a sus clientes a una página con el botón de enlace.</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="ad-btn" className="label">Texto del botón</label>
                  <input id="ad-btn" value={config.buttonText ?? ''} onChange={(e) => set({ buttonText: e.target.value })} maxLength={40} placeholder="Ver más" className="input" />
                </div>
                <div>
                  <label htmlFor="ad-url" className="label">Enlace</label>
                  <input id="ad-url" value={config.url ?? ''} onChange={(e) => set({ url: e.target.value })} placeholder="https://" className={`input ${invalid('url')}`} aria-invalid={!!show('url')} />
                  {show('url') && <p className={ERR}>{show('url')}</p>}
                </div>
              </div>
              <div>
                <span className="label">Texto del anuncio <span className="text-[#8D9590]">(opcional)</span></span>
                <RichTextEditor value={text} onChange={setText} maxLength={500} label="Texto del anuncio" />
              </div>
              <div>
                <span className={SECTION_TITLE}>Tipografía del botón</span>
                <div className="grid grid-cols-2 gap-3">
                  {fontSelect('Fuente del botón', config.buttonFont, (v) => set({ buttonFont: v }))}
                  <div>
                    <span className="mb-1.5 block text-[12px] text-[#5B6670]">Tamaño</span>
                    <input type="number" min={10} max={40} aria-label="Tamaño de fuente del botón" value={config.buttonFontSize ?? 16} onChange={(e) => set({ buttonFontSize: Number(e.target.value) || 16 })} className="input" />
                  </div>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {colorInput('Color texto', config.buttonTextColor, '#ffffff', (v) => set({ buttonTextColor: v }))}
                {colorInput('Color botón', config.buttonColor, BTN_DEFAULT, (v) => set({ buttonColor: v }))}
              </div>
            </div>
          )}

          {type === 'SUBSCRIBE' && (
            <div className="grid gap-4 rounded-[8px] border border-[#E4DFD3] p-4">
              <div>
                <p className="text-[13px] font-semibold text-[#0B2D45]">Suscríbete</p>
                <p className="mt-0.5 text-[12px] text-[#5B6670]">Capture datos de sus clientes para su lista VIP.</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="ad-title" className="label">Título <span className="text-[#8D9590]">(opcional)</span></label>
                  <input id="ad-title" value={config.formTitle ?? ''} maxLength={60} onChange={(e) => set({ formTitle: e.target.value })} className={`input ${invalid('title')}`} />
                </div>
                <div>
                  <label htmlFor="ad-label" className="label">Etiqueta del botón</label>
                  <input id="ad-label" value={config.formLabel ?? ''} onChange={(e) => set({ formLabel: e.target.value })} className={`input ${invalid('title')}`} placeholder="Suscribirme" />
                </div>
              </div>
              {show('title') && <p className={`${ERR} -mt-2`}>{show('title')}</p>}
              <div>
                <span className={SECTION_TITLE}>Descripción <span className="font-normal text-[#8D9590]">(opcional)</span></span>
                <RichTextEditor value={text} onChange={setText} maxLength={500} label="Descripción de la suscripción" />
              </div>
              <div>
                <span className={SECTION_TITLE}>Campos a preguntar</span>
                <div className="flex flex-wrap gap-2">
                  {FIELD_OPTIONS.map((f) => {
                    const on = (config.formFields ?? ['Nombre', 'Correo']).includes(f);
                    return (
                      <button
                        key={f}
                        type="button"
                        aria-pressed={on}
                        onClick={() => {
                          const current = config.formFields ?? ['Nombre', 'Correo'];
                          set({ formFields: on ? current.filter((x) => x !== f) : [...current, f] });
                        }}
                        className={`rounded-full border px-3 py-1 text-[13px] transition-colors ${on ? 'border-[#0B2D45] bg-[#0B2D45] text-white' : 'border-[#E4DFD3] bg-white text-[#5B6670]'}`}
                      >
                        {f}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {colorInput('Color botón', config.buttonColor, BTN_DEFAULT, (v) => set({ buttonColor: v }))}
                {colorInput('Color texto', config.buttonTextColor, '#ffffff', (v) => set({ buttonTextColor: v }))}
              </div>
            </div>
          )}

          {type === 'PRODUCT' && (
            <div className="grid gap-4 rounded-[8px] border border-[#E4DFD3] p-4">
              <div>
                <p className="text-[13px] font-semibold text-[#0B2D45]">Producto destacado</p>
                <p className="mt-0.5 text-[12px] text-[#5B6670]">Seleccione un menú y un producto para su anuncio.</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="ad-menu" className="label">Menú</label>
                  <select id="ad-menu" value={config.menuId ?? ''} onChange={(e) => set({ menuId: e.target.value ? Number(e.target.value) : null })} className="input">
                    <option value="">Seleccionar…</option>
                    {menus.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="ad-product" className="label">Producto</label>
                  <select id="ad-product" value={config.productId ?? ''} onChange={(e) => set({ productId: e.target.value ? Number(e.target.value) : null })} className={`input ${invalid('product')}`} aria-invalid={!!show('product')}>
                    <option value="">Elija un producto…</option>
                    {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                  {show('product') && <p className={ERR}>{show('product')}</p>}
                </div>
              </div>
              <div>
                <label htmlFor="ad-ptext" className="label">Texto para el anuncio <span className="text-[#8D9590]">(opcional)</span></label>
                <textarea id="ad-ptext" value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={300} className="input" placeholder="Promoción" />
              </div>
            </div>
          )}

          {/* Sedes */}
          <div>
            <span className={SECTION_TITLE}>Dónde se publica</span>
            <div role="group" aria-label="Sedes" className="flex flex-wrap gap-2">
              {sedes.map((s) => {
                const on = sedeIds.includes(s.id);
                return (
                  <button key={s.id} type="button" aria-pressed={on} onClick={() => toggleSede(s.id)}
                    className={`rounded-full border px-3 py-1 text-[13px] transition-colors ${on ? 'border-[#0B2D45] bg-[#0B2D45] text-white' : 'border-[#E4DFD3] bg-white text-[#0B2D45] hover:bg-[#F8F5EE]'}`}>
                    {s.name}
                  </button>
                );
              })}
              {sedes.length > 1 && (
                <button type="button" onClick={() => setSedeIds(sedeIds.length === sedes.length ? [] : sedes.map((s) => s.id))} className="rounded-full border border-dashed border-[#C9BFA6] px-3 py-1 text-[13px] text-[#5B6670] hover:bg-[#F8F5EE]">
                  {sedeIds.length === sedes.length ? 'Ninguna' : 'Todas'}
                </button>
              )}
              {sedes.length === 0 && <span className="text-[12px] text-[#5B6670]">No hay sedes activas.</span>}
            </div>
            {show('sedes') ? <p className={ERR}>{show('sedes')}</p> : <p className="mt-1 text-[12px] text-[#5B6670]">Puede publicarse en varias sedes a la vez.</p>}
          </div>

          {/* Programar */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ad-start" className="label">Inicia</label>
              <input id="ad-start" type="date" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} className="input" />
            </div>
            <div>
              <label htmlFor="ad-end" className="label">Termina</label>
              <input id="ad-end" type="date" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} className={`input ${invalid('end')}`} aria-invalid={!!show('end')} />
              {show('end') ? <p className={ERR}>{show('end')}</p> : <p className="mt-1 text-[12px] text-[#5B6670]">Vacío = sin fecha de fin.</p>}
            </div>
            <div>
              <label htmlFor="ad-secs" className="label">Aparece después de (segundos)</label>
              <input id="ad-secs" type="number" min={0} value={config.showAfterSeconds ?? 0} onChange={(e) => set({ showAfterSeconds: Math.max(0, Number(e.target.value) || 0) })} className="input" />
              <p className="mt-1 text-[12px] text-[#5B6670]">Tiempo mínimo en la página antes de mostrarlo.</p>
            </div>
            <div>
              <span className="label">Estado</span>
              <div className="flex items-center gap-3 pt-1">
                <Toggle label="Anuncio activo" checked={active} onChange={setActive} hideLabel />
                <span className="text-[13px] text-[#0B2D45]">{active ? 'Activo' : 'Pausado'}</span>
              </div>
            </div>
          </div>

          {onDelete && (
            <div className="border-t border-[#E4DFD3] pt-4">
              {askDelete ? (
                <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[#F4C7C3] bg-[#FDECEA] px-3 py-2 text-[13px] text-[#A3281C]">
                  <span>¿Eliminar este anuncio? Se quitará de sus sedes y no se puede deshacer.</span>
                  <span className="flex gap-2">
                    <button type="button" onClick={() => setAskDelete(false)} className="btn btn-secondary btn-sm">Cancelar</button>
                    <button type="button" disabled={deleting} onClick={confirmDelete} className="btn btn-sm bg-[#A3281C] text-white hover:bg-[#8A2016]">{deleting ? 'Eliminando…' : 'Sí, eliminar'}</button>
                  </span>
                </div>
              ) : (
                <button type="button" onClick={() => setAskDelete(true)} className="btn btn-secondary border-[#F4C7C3] !text-[#A3281C] hover:!bg-[#FDECEA]">Eliminar anuncio</button>
              )}
            </div>
          )}
        </div>

        {/* Vista previa */}
        <aside aria-label="Vista previa" className="grid gap-2.5 min-[1100px]:sticky min-[1100px]:top-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif-display text-[22px] font-bold text-[#0B2D45]">Vista previa</h2>
            <span className="text-[12px] text-[#5B6670]">{secs ? `A los ${secs} s de entrar` : 'Al entrar a la sede'}</span>
          </div>
          <div
            className="relative grid min-h-[480px] place-items-center overflow-hidden rounded-[12px] border border-[#E4DFD3] px-4 py-6"
            style={{ background: 'linear-gradient(rgba(11,45,69,.55), rgba(11,45,69,.55)), url(/admin/preview-bg.png) center / cover' }}
          >
            <div className="relative max-h-[560px] w-full max-w-[330px] overflow-y-auto rounded-[14px] border border-[#C9A85C]/50 bg-[#FBF8F1] shadow-[0_16px_40px_rgba(0,0,0,.35)]">
              <span className="absolute right-2.5 top-2.5 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white" aria-hidden="true">
                <svg width="11" height="11" viewBox="0 0 14 14" fill="none"><path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
              </span>
              {isEmpty && (
                <div className="px-5 pb-2 pt-10 text-center text-[13px] text-[#5B6670]">Agregue una imagen o un texto para ver aquí su anuncio.</div>
              )}
              <AdContent ad={previewAd} />
            </div>
          </div>
          <p className="text-[12px] text-[#5B6670]">Así verá el cliente la ventana emergente al entrar a la sede.</p>
        </aside>
      </div>
    </div>
  );
}
