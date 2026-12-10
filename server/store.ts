import {
  DEFAULT_SETTINGS,
  shippingFor,
  slugify,
  type CartInput,
  type Photo,
  type Product,
  type ProductInput,
  type Quote,
  type QuoteLine,
  type Settings,
  type Size,
  type Variant,
  type View,
} from "../shared/catalogue.ts";
import { transaction, type Db } from "./db.ts";

interface ProductRow {
  id: number;
  slug: string;
  name: string;
  collection: Product["collection"];
  team_kind: Product["teamKind"];
  team: string;
  country: string;
  season: string;
  maker: string;
  condition: Product["condition"];
  description: string;
  price: number;
  old_price: number | null;
  published: number;
  featured: number;
  created_at: string;
}

const SIZE_ORDER = "CASE size WHEN 'XS' THEN 0 WHEN 'S' THEN 1 WHEN 'M' THEN 2 WHEN 'L' THEN 3 WHEN 'XL' THEN 4 ELSE 5 END";
const VIEW_ORDER = "CASE view WHEN 'recto' THEN 0 WHEN 'verso' THEN 1 ELSE 2 END, position, id";

export function photoUrl(file: string) {
  return `/photos/${file}`;
}

function hydrate(db: Db, rows: ProductRow[]): Product[] {
  if (rows.length === 0) return [];
  const ids = rows.map(r => r.id);
  const marks = ids.map(() => "?").join(",");
  const variants = db
    .prepare(`SELECT id, product_id, size, stock FROM variant WHERE product_id IN (${marks}) ORDER BY ${SIZE_ORDER}`)
    .all(...ids) as { id: number; product_id: number; size: Size; stock: number }[];
  const photos = db
    .prepare(`SELECT id, product_id, file, view FROM photo WHERE product_id IN (${marks}) ORDER BY ${VIEW_ORDER}`)
    .all(...ids) as { id: number; product_id: number; file: string; view: View }[];

  return rows.map(r => {
    const alt = `${r.name}, ${r.season}`;
    return {
      id: r.id,
      slug: r.slug,
      name: r.name,
      collection: r.collection,
      teamKind: r.team_kind,
      team: r.team,
      country: r.country,
      season: r.season,
      maker: r.maker,
      condition: r.condition,
      description: r.description,
      price: r.price,
      oldPrice: r.old_price,
      published: r.published === 1,
      featured: r.featured === 1,
      createdAt: r.created_at,
      variants: variants
        .filter(v => v.product_id === r.id)
        .map((v): Variant => ({ id: v.id, size: v.size, stock: v.stock })),
      photos: photos
        .filter(p => p.product_id === r.id)
        .map((p): Photo => ({
          id: p.id,
          url: photoUrl(p.file),
          view: p.view,
          alt: `${alt}, ${p.view === "recto" ? "devant" : p.view === "verso" ? "dos" : "détail"}`,
        })),
    };
  });
}

/* ---------- Catalogue ---------- */

export function listProducts(db: Db, { includeHidden = false } = {}): Product[] {
  const rows = db
    .prepare(
      `SELECT * FROM product ${includeHidden ? "" : "WHERE published = 1"}
       ORDER BY featured DESC, created_at DESC, id DESC`,
    )
    .all() as unknown as ProductRow[];
  return hydrate(db, rows);
}

export function getProduct(db: Db, key: { slug: string } | { id: number }, { includeHidden = false } = {}) {
  const [col, value] = "slug" in key ? ["slug", key.slug] : ["id", key.id];
  const row = db
    .prepare(`SELECT * FROM product WHERE ${col} = ? ${includeHidden ? "" : "AND published = 1"}`)
    .get(value) as ProductRow | undefined;
  return row ? hydrate(db, [row])[0] : null;
}

function uniqueSlug(db: Db, input: ProductInput, exceptId?: number) {
  const base = slugify(`${input.team} ${input.season} ${input.name}`) || "maillot";
  let slug = base;
  for (let n = 2; ; n++) {
    const hit = db.prepare("SELECT id FROM product WHERE slug = ?").get(slug) as { id: number } | undefined;
    if (!hit || hit.id === exceptId) return slug;
    slug = `${base}-${n}`;
  }
}

function writeVariants(db: Db, productId: number, variants: ProductInput["variants"]) {
  const keep = variants.map(v => v.size);
  db.prepare(
    `DELETE FROM variant WHERE product_id = ? AND size NOT IN (${keep.map(() => "?").join(",") || "''"})`,
  ).run(productId, ...keep);
  const upsert = db.prepare(
    `INSERT INTO variant (product_id, size, stock) VALUES (?, ?, ?)
     ON CONFLICT (product_id, size) DO UPDATE SET stock = excluded.stock`,
  );
  for (const v of variants) upsert.run(productId, v.size, v.stock);
}

export function createProduct(db: Db, input: ProductInput): Product {
  return transaction(db, () => {
    const res = db
      .prepare(
        `INSERT INTO product (slug, name, collection, team_kind, team, country, season, maker, condition,
          description, price, old_price, published, featured)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        uniqueSlug(db, input),
        input.name,
        input.collection,
        input.teamKind,
        input.team,
        input.country,
        input.season,
        input.maker,
        input.condition,
        input.description,
        input.price,
        input.oldPrice,
        input.published ? 1 : 0,
        input.featured ? 1 : 0,
      );
    const id = Number(res.lastInsertRowid);
    writeVariants(db, id, input.variants);
    return getProduct(db, { id }, { includeHidden: true })!;
  });
}

export function updateProduct(db: Db, id: number, input: ProductInput): Product | null {
  return transaction(db, () => {
    const res = db
      .prepare(
        `UPDATE product SET slug = ?, name = ?, collection = ?, team_kind = ?, team = ?, country = ?, season = ?,
          maker = ?, condition = ?, description = ?, price = ?, old_price = ?, published = ?, featured = ?,
          updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
         WHERE id = ?`,
      )
      .run(
        uniqueSlug(db, input, id),
        input.name,
        input.collection,
        input.teamKind,
        input.team,
        input.country,
        input.season,
        input.maker,
        input.condition,
        input.description,
        input.price,
        input.oldPrice,
        input.published ? 1 : 0,
        input.featured ? 1 : 0,
        id,
      );
    if (res.changes === 0) return null;
    writeVariants(db, id, input.variants);
    return getProduct(db, { id }, { includeHidden: true });
  });
}

/** Returns the photo files that belonged to the product, so the caller can delete them from disk. */
export function deleteProduct(db: Db, id: number): string[] | null {
  return transaction(db, () => {
    const files = (db.prepare("SELECT file FROM photo WHERE product_id = ?").all(id) as { file: string }[]).map(
      p => p.file,
    );
    const res = db.prepare("DELETE FROM product WHERE id = ?").run(id);
    return res.changes === 0 ? null : files;
  });
}

export function addPhoto(db: Db, productId: number, file: string, view: View) {
  const { n } = db.prepare("SELECT COUNT(*) AS n FROM photo WHERE product_id = ?").get(productId) as { n: number };
  db.prepare("INSERT INTO photo (product_id, file, view, position) VALUES (?, ?, ?, ?)").run(productId, file, view, n);
}

export function deletePhoto(db: Db, productId: number, photoId: number): string | null {
  const row = db.prepare("SELECT file FROM photo WHERE id = ? AND product_id = ?").get(photoId, productId) as
    | { file: string }
    | undefined;
  if (!row) return null;
  db.prepare("DELETE FROM photo WHERE id = ?").run(photoId);
  return row.file;
}

export function productExists(db: Db, id: number) {
  return db.prepare("SELECT 1 FROM product WHERE id = ?").get(id) !== undefined;
}

/* ---------- Settings ---------- */

export function getSettings(db: Db): Settings {
  const rows = db.prepare("SELECT key, value FROM setting").all() as { key: string; value: string }[];
  const stored = Object.fromEntries(rows.map(r => [r.key, JSON.parse(r.value)]));
  const out = { ...DEFAULT_SETTINGS };
  for (const key of Object.keys(out) as (keyof Settings)[]) {
    if (key in stored) (out as Record<string, unknown>)[key] = stored[key];
  }
  return out;
}

export function saveSettings(db: Db, settings: Settings) {
  transaction(db, () => {
    const put = db.prepare(
      "INSERT INTO setting (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value",
    );
    for (const [key, value] of Object.entries(settings)) put.run(key, JSON.stringify(value));
  });
}

/* ---------- Cart ---------- */

/**
 * Prices a cart from the database only. The browser sends variant ids and quantities;
 * names, prices and stock always come from here, never from the request.
 */
export function quote(db: Db, cart: CartInput): Quote {
  const settings = getSettings(db);
  const lines: QuoteLine[] = [];
  const removed: number[] = [];
  const seen = new Map<number, number>();
  for (const l of cart.lines) seen.set(l.variantId, (seen.get(l.variantId) ?? 0) + l.quantity);

  const find = db.prepare(
    `SELECT v.id, v.size, v.stock, p.slug, p.name, p.price,
       (SELECT file FROM photo WHERE product_id = p.id ORDER BY ${VIEW_ORDER} LIMIT 1) AS file
     FROM variant v JOIN product p ON p.id = v.product_id
     WHERE v.id = ? AND p.published = 1`,
  );
  for (const [variantId, asked] of seen) {
    const row = find.get(variantId) as
      | { id: number; size: Size; stock: number; slug: string; name: string; price: number; file: string | null }
      | undefined;
    if (!row) {
      removed.push(variantId);
      continue;
    }
    const quantity = Math.min(asked, 10);
    const available = Math.min(quantity, row.stock);
    lines.push({
      variantId,
      productSlug: row.slug,
      name: row.name,
      size: row.size,
      photo: row.file ? photoUrl(row.file) : null,
      unitPrice: row.price,
      quantity,
      available,
      lineTotal: row.price * available,
    });
  }
  const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);
  const shipping = shippingFor(subtotal, settings);
  return {
    lines,
    removed,
    subtotal,
    shipping,
    total: subtotal + shipping,
    paymentOpen: false,
    paymentMessage: settings.paymentMessage,
  };
}
