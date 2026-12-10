import { mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import type { ProductInput } from "../shared/catalogue.ts";
import { ADMIN_HEADER, COOKIE, createApp, imageType } from "../server/app.ts";
import { LoginThrottle, setAdminPassword } from "../server/auth.ts";
import { openDb, type Db } from "../server/db.ts";

const PASSWORD = "mot-de-passe-de-test-123";

const jersey = (over: Partial<ProductInput> = {}): ProductInput => ({
  name: "Maillot domicile",
  collection: "retro",
  teamKind: "selection",
  team: "France",
  country: "France",
  season: "1998",
  maker: "",
  condition: "bon",
  description: "",
  price: 8900,
  oldPrice: null,
  published: true,
  featured: false,
  variants: [
    { size: "M", stock: 2 },
    { size: "L", stock: 0 },
  ],
  ...over,
});

let db: Db;
let photoDir: string;
let app: ReturnType<typeof createApp>;

beforeEach(() => {
  db = openDb(":memory:");
  photoDir = mkdtempSync(join(tmpdir(), "ek-photos-"));
  app = createApp({ db, photoDir, production: false });
  setAdminPassword(db, PASSWORD);
});

async function signIn(): Promise<string> {
  const res = await app.request("/api/admin/connexion", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ password: PASSWORD }),
  });
  expect(res.status).toBe(200);
  const cookie = res.headers.get("set-cookie")!;
  expect(cookie).toContain("HttpOnly");
  expect(cookie).toContain("SameSite=Strict");
  return cookie.split(";")[0];
}

async function admin(path: string, method: string, cookie: string, body?: unknown) {
  return app.request(path, {
    method,
    headers: { cookie, "content-type": "application/json", [ADMIN_HEADER]: "1" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function createJersey(cookie: string, over: Partial<ProductInput> = {}) {
  const res = await admin("/api/admin/produits", "POST", cookie, jersey(over));
  expect(res.status).toBe(201);
  return ((await res.json()) as { product: { id: number; slug: string; variants: { id: number; size: string }[] } })
    .product;
}

describe("catalogue public", () => {
  it("ne montre que les maillots publiés", async () => {
    const cookie = await signIn();
    await createJersey(cookie);
    await createJersey(cookie, { name: "Caché", published: false });
    const res = await app.request("/api/catalogue");
    const body = (await res.json()) as { products: { name: string }[] };
    expect(body.products.map(p => p.name)).toEqual(["Maillot domicile"]);
  });

  it("donne un slug lisible et unique", async () => {
    const cookie = await signIn();
    const a = await createJersey(cookie);
    const b = await createJersey(cookie);
    expect(a.slug).toBe("france-1998-maillot-domicile");
    expect(b.slug).toBe("france-1998-maillot-domicile-2");
    expect((await app.request(`/api/produits/${a.slug}`)).status).toBe(200);
    expect((await app.request("/api/produits/inconnu")).status).toBe(404);
  });
});

describe("panier", () => {
  it("recalcule tout côté serveur et plafonne au stock", async () => {
    const cookie = await signIn();
    const p = await createJersey(cookie);
    const m = p.variants.find(v => v.size === "M")!;
    const l = p.variants.find(v => v.size === "L")!;
    const res = await app.request("/api/panier", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        lines: [
          { variantId: m.id, quantity: 3 },
          { variantId: l.id, quantity: 1 },
          { variantId: 9999, quantity: 1 },
        ],
      }),
    });
    const q = (await res.json()) as {
      lines: { size: string; available: number; lineTotal: number }[];
      removed: number[];
      subtotal: number;
      shipping: number;
      total: number;
      paymentOpen: boolean;
    };
    expect(q.lines.map(x => [x.size, x.available, x.lineTotal])).toEqual([
      ["M", 2, 17800],
      ["L", 0, 0],
    ]);
    expect(q.removed).toEqual([9999]);
    expect(q.subtotal).toBe(17800);
    expect(q.shipping).toBe(590);
    expect(q.total).toBe(18390);
    expect(q.paymentOpen).toBe(false);
  });

  it("offre la livraison au-delà du seuil réglé", async () => {
    const cookie = await signIn();
    const p = await createJersey(cookie);
    const settings = (await (await admin("/api/admin/reglages", "GET", cookie)).json()) as {
      settings: Record<string, unknown>;
    };
    const put = await admin("/api/admin/reglages", "PUT", cookie, { ...settings.settings, freeShippingFrom: 15000 });
    expect(put.status).toBe(200);
    const res = await app.request("/api/panier", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ lines: [{ variantId: p.variants[0].id, quantity: 2 }] }),
    });
    expect(((await res.json()) as { shipping: number }).shipping).toBe(0);
  });

  it("refuse un panier mal formé", async () => {
    const res = await app.request("/api/panier", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ lines: [{ variantId: 1, quantity: 0 }] }),
    });
    expect(res.status).toBe(400);
  });

  it("ignore les maillots dépubliés", async () => {
    const cookie = await signIn();
    const p = await createJersey(cookie, { published: false });
    const res = await app.request("/api/panier", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ lines: [{ variantId: p.variants[0].id, quantity: 1 }] }),
    });
    const q = (await res.json()) as { lines: unknown[]; removed: number[] };
    expect(q.lines).toEqual([]);
    expect(q.removed).toEqual([p.variants[0].id]);
  });
});

describe("administration", () => {
  it("bloque tout sans session", async () => {
    expect((await app.request("/api/admin/produits")).status).toBe(401);
    const res = await app.request("/api/admin/connexion", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password: "faux" }),
    });
    expect(res.status).toBe(401);
  });

  it("refuse une modification sans l'en-tête admin", async () => {
    const cookie = await signIn();
    const res = await app.request("/api/admin/produits", {
      method: "POST",
      headers: { cookie, "content-type": "application/json" },
      body: JSON.stringify(jersey()),
    });
    expect(res.status).toBe(403);
  });

  it("met à jour les tailles et le stock", async () => {
    const cookie = await signIn();
    const p = await createJersey(cookie);
    const res = await admin(`/api/admin/produits/${p.id}`, "PUT", cookie, {
      ...jersey(),
      price: 9900,
      variants: [
        { size: "M", stock: 5 },
        { size: "XL", stock: 1 },
      ],
    });
    const body = (await res.json()) as { product: { price: number; variants: { id: number; size: string; stock: number }[] } };
    expect(body.product.price).toBe(9900);
    expect(body.product.variants.map(v => [v.size, v.stock])).toEqual([
      ["M", 5],
      ["XL", 1],
    ]);
    // The M variant keeps its id, so carts already holding it stay valid.
    expect(body.product.variants[0].id).toBe(p.variants.find(v => v.size === "M")!.id);
  });

  it("valide la saisie en français", async () => {
    const cookie = await signIn();
    const res = await admin("/api/admin/produits", "POST", cookie, jersey({ price: 50 }));
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: string }).error).toBe("Le prix minimum est 1 €.");
    const dup = await admin("/api/admin/produits", "POST", cookie, {
      ...jersey(),
      variants: [
        { size: "M", stock: 1 },
        { size: "M", stock: 2 },
      ],
    });
    expect(((await dup.json()) as { error: string }).error).toBe("Une taille apparaît deux fois.");
  });

  it("accepte une vraie image et refuse le reste", async () => {
    const cookie = await signIn();
    const p = await createJersey(cookie);
    const send = (bytes: Uint8Array<ArrayBuffer>, name: string) => {
      const form = new FormData();
      form.set("photo", new File([bytes], name));
      form.set("view", "recto");
      return app.request(`/api/admin/produits/${p.id}/photos`, {
        method: "POST",
        headers: { cookie, [ADMIN_HEADER]: "1" },
        body: form,
      });
    };
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const ok = await send(png, "maillot.png");
    expect(ok.status).toBe(201);
    const body = (await ok.json()) as { product: { photos: { id: number; url: string }[] } };
    expect(body.product.photos[0].url).toMatch(/^\/photos\/\d+-[0-9a-f]{16}\.png$/);
    expect(readdirSync(photoDir)).toHaveLength(1);

    const fake = await send(new TextEncoder().encode("<svg onload=alert(1)>"), "maillot.png");
    expect(fake.status).toBe(415);

    const del = await admin(`/api/admin/produits/${p.id}/photos/${body.product.photos[0].id}`, "DELETE", cookie);
    expect(del.status).toBe(200);
    expect(readdirSync(photoDir)).toHaveLength(0);
  });

  it("supprime un maillot avec ses photos", async () => {
    const cookie = await signIn();
    const p = await createJersey(cookie);
    expect((await admin(`/api/admin/produits/${p.id}`, "DELETE", cookie)).status).toBe(200);
    expect((await admin(`/api/admin/produits/${p.id}`, "GET", cookie)).status).toBe(404);
  });

  it("ferme la session à la déconnexion et au changement de mot de passe", async () => {
    let cookie = await signIn();
    await admin("/api/admin/deconnexion", "POST", cookie);
    expect((await app.request("/api/admin/produits", { headers: { cookie } })).status).toBe(401);
    cookie = await signIn();
    setAdminPassword(db, "un-autre-mot-de-passe");
    expect((await app.request("/api/admin/produits", { headers: { cookie } })).status).toBe(401);
    expect(COOKIE).toBe("ek_admin");
  });

  it("refuse un mot de passe trop court", () => {
    expect(() => setAdminPassword(db, "court")).toThrow("au moins 12");
  });
});

describe("garde-fous", () => {
  it("limite les essais de mot de passe", () => {
    const t = new LoginThrottle();
    for (let i = 0; i < 5; i++) t.fail("ip", 0);
    expect(t.blockedFor("ip", 1000)).toBeGreaterThan(0);
    expect(t.blockedFor("ip", 16 * 60_000)).toBe(0);
    expect(t.blockedFor("autre", 1000)).toBe(0);
  });

  it("reconnaît les images par leur contenu", () => {
    expect(imageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("jpg");
    expect(imageType(new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 "))).toBe("webp");
    expect(imageType(new TextEncoder().encode("GIF89a"))).toBe(null);
  });

  it("envoie des en-têtes de sécurité", async () => {
    const res = await app.request("/api/catalogue");
    expect(res.headers.get("content-security-policy")).toContain("default-src 'self'");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
  });
});
