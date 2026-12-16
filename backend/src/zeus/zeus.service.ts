import { BadGatewayException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export type ZeusStatus = 'CHANGED' | 'SAME' | 'NOT_FOUND' | 'ERROR';

export interface ZeusPreviewItem {
  productId: number;
  productName: string;
  menuName: string;
  priceId: number;
  priceName: string;
  code: string;
  oldValue: number;
  newValue: number | null;
  status: ZeusStatus;
  message?: string;
}

const xmlEscape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const xmlUnescape = (s: string) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const tag = (xml: string, name: string) => {
  const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'));
  return m ? m[1].trim() : null;
};

@Injectable()
export class ZeusService {
  constructor(private readonly prisma: PrismaService) {}

  private config() {
    const url = process.env.URL_ZEUS, user = process.env.USER_ZEUS, password = process.env.PASSWORD_ZEUS;
    if (!url || !user || !password) {
      throw new ServiceUnavailableException('La conexión con Zeus no está configurada (URL_ZEUS, USER_ZEUS, PASSWORD_ZEUS).');
    }
    return { url, user, password };
  }

  /** Consulta un código en Zeus y devuelve su precio de venta (`vventa`) o null si no existe. */
  async fetchPrice(code: string): Promise<number | null> {
    const { url, user, password } = this.config();
    const body =
      `<soap:Envelope xmlns:soap="http://www.w3.org/2003/05/soap-envelope" xmlns:nam="http://www.w3.org/XML/1998/namespace:lang">` +
      `<soap:Header/><soap:Body><nam:ExecuteActionSOAP><nam:Request><nam:TypeSQL>true</nam:TypeSQL>` +
      `<nam:DynamicProperty></nam:DynamicProperty><nam:User>${xmlEscape(user)}</nam:User><nam:Password>${xmlEscape(password)}</nam:Password>` +
      `<nam:Action>3_ConsultarProductosMenu</nam:Action><nam:Body><![CDATA[<Interfaz_ZeusPOS><CodigoP>${xmlEscape(code)}</CodigoP></Interfaz_ZeusPOS>]]></nam:Body>` +
      `</nam:Request></nam:ExecuteActionSOAP></soap:Body></soap:Envelope>`;

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 20000);
    let text: string;
    try {
      const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/xml; charset=utf-8' }, body, signal: ctrl.signal });
      text = await res.text();
      if (!res.ok) throw new BadGatewayException(`Zeus respondió HTTP ${res.status}`);
    } catch (e: any) {
      if (e instanceof BadGatewayException) throw e;
      throw new BadGatewayException(e?.name === 'AbortError' ? 'Zeus tardó demasiado en responder' : `No se pudo conectar con Zeus (${e?.cause?.code ?? e?.message ?? 'sin respuesta'})`);
    } finally {
      clearTimeout(timer);
    }

    // El documento útil viene escapado dentro de <Body>; se desescapa y se lee.
    const inner = xmlUnescape(tag(text, 'Body') ?? text);
    const item = tag(inner, 'item');
    if (!item) return null;
    const raw = tag(item, 'vventa');
    const value = raw === null ? NaN : Number(raw.replace(',', '.'));
    return Number.isFinite(value) ? value : null;
  }

  /** Precios con código (propio, o el del producto si tiene un único precio sin código). */
  private async collect(menuId?: number) {
    const products = await this.prisma.product.findMany({
      where: { deletedAt: null, ...(menuId ? { category: { menuId } } : {}) },
      include: { prices: { orderBy: { sortOrder: 'asc' } }, category: { include: { menu: true } } },
      orderBy: [{ categoryId: 'asc' }, { sortOrder: 'asc' }],
    });
    const rows: { product: (typeof products)[number]; price: (typeof products)[number]['prices'][number]; code: string }[] = [];
    for (const product of products) {
      for (const price of product.prices) {
        const code = price.code?.trim() || '';
        if (code) rows.push({ product, price, code });
      }
    }
    return rows;
  }

  /** Consulta Zeus y devuelve qué cambiaría, sin guardar nada. */
  async preview(menuId?: number): Promise<{ items: ZeusPreviewItem[]; summary: Record<ZeusStatus | 'total', number> }> {
    this.config();
    const rows = await this.collect(menuId);
    const codes = [...new Set(rows.map((r) => r.code))];
    const results = new Map<string, { value: number | null; error?: string }>();

    // Si Zeus no responde varias veces seguidas se deja de insistir (evita esperas de minutos).
    let next = 0, failures = 0, lastError = '';
    const worker = async () => {
      while (next < codes.length) {
        const code = codes[next++];
        if (failures >= 3) { results.set(code, { value: null, error: lastError }); continue; }
        try { results.set(code, { value: await this.fetchPrice(code) }); failures = 0; }
        catch (e: any) {
          lastError = e?.message ?? 'Error consultando Zeus';
          failures++;
          results.set(code, { value: null, error: lastError });
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(5, codes.length) }, worker));

    const items: ZeusPreviewItem[] = rows.map(({ product, price, code }) => {
      const r = results.get(code)!;
      const base = {
        productId: product.id, productName: product.name, menuName: product.category?.menu?.name ?? '',
        priceId: price.id, priceName: price.name, code, oldValue: Number(price.value),
      };
      if (r.error) return { ...base, newValue: null, status: 'ERROR' as const, message: r.error };
      if (r.value === null) return { ...base, newValue: null, status: 'NOT_FOUND' as const, message: 'Zeus no devolvió precio para este código' };
      return { ...base, newValue: r.value, status: r.value === base.oldValue ? ('SAME' as const) : ('CHANGED' as const) };
    });
    const summary = { total: items.length, CHANGED: 0, SAME: 0, NOT_FOUND: 0, ERROR: 0 };
    items.forEach((i) => summary[i.status]++);
    return { items, summary };
  }

  /** Guarda los precios indicados y deja el cambio en el historial de cada producto. */
  async apply(changes: { priceId: number; value: number }[], userId?: number) {
    const ids = changes.map((c) => c.priceId);
    const prices = await this.prisma.productPrice.findMany({
      where: { id: { in: ids } },
      include: { product: { include: { prices: { orderBy: { sortOrder: 'asc' } } } } },
    });
    const byId = new Map(prices.map((p) => [p.id, p]));
    const perProduct = new Map<number, { name: string; before: string; original: { id: number; name: string; value: unknown }[]; after: Map<number, number> }>();
    const fmt = (list: { name: string; value: unknown }[]) => list.map((p) => `${p.name ? `${p.name}: ` : ''}$${Number(p.value)}`).join(' | ');

    const onlyChanged = changes.filter((c) => {
      const price = byId.get(c.priceId);
      return price && Number(price.value) !== c.value;
    });
    if (onlyChanged.length === 0) return { updated: 0, products: 0 };

    await this.prisma.$transaction(async (tx) => {
      for (const c of onlyChanged) {
        await tx.productPrice.update({ where: { id: c.priceId }, data: { value: c.value } });
      }
      for (const c of onlyChanged) {
        const price = byId.get(c.priceId)!;
        const entry = perProduct.get(price.productId) ?? { name: price.product.name, before: fmt(price.product.prices), original: price.product.prices, after: new Map<number, number>() };
        entry.after.set(price.id, c.value);
        perProduct.set(price.productId, entry);
      }
      for (const [productId, e] of perProduct) {
        const after = e.original.map((p) => ({ name: p.name, value: e.after.get(p.id) ?? p.value }));
        await tx.history.create({
          data: { entityType: 'PRODUCT', entityId: productId, entityName: e.name, action: 'EDIT', userId: userId ?? null, fieldName: 'prices', oldValue: e.before, newValue: `${fmt(after)} (actualizado desde Zeus)` },
        });
      }
    });
    return { updated: onlyChanged.length, products: perProduct.size };
  }
}
