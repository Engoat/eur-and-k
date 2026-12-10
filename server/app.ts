import { Hono, type Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { secureHeaders } from "hono/secure-headers";
import { randomBytes } from "node:crypto";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { cartInput, productInput, settingsInput, type View } from "../shared/catalogue.ts";
import {
  adminConfigured,
  login,
  LoginThrottle,
  logout,
  SESSION_MAX_AGE,
  sessionValid,
} from "./auth.ts";
import type { Db } from "./db.ts";
import * as store from "./store.ts";

export const COOKIE = "ek_admin";
/** Admin requests that change something must carry this header: a plain cross-site form cannot add it. */
export const ADMIN_HEADER = "x-eurandk-admin";
const MAX_PHOTO_BYTES = 8 * 1024 * 1024;

export interface AppOptions {
  db: Db;
  photoDir: string;
  production: boolean;
  /** How to read the caller's address for the login throttle. */
  clientIp?: (c: Context) => string;
}

class HttpError extends Error {
  readonly status: 400 | 401 | 403 | 404 | 413 | 415 | 429;
  constructor(status: HttpError["status"], message: string) {
    super(message);
    this.status = status;
  }
}

function parse<T>(schema: z.ZodType<T>, body: unknown): T {
  const res = schema.safeParse(body);
  if (!res.success) {
    const first = res.error.issues[0];
    throw new HttpError(400, first?.message ?? "Données invalides.");
  }
  return res.data;
}

async function jsonBody(c: Context): Promise<unknown> {
  try {
    return await c.req.json();
  } catch {
    throw new HttpError(400, "Le corps de la requête n’est pas du JSON valide.");
  }
}

function idParam(c: Context, name = "id") {
  const id = Number(c.req.param(name));
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(404, "Introuvable.");
  return id;
}

/** Recognises JPEG, PNG and WebP from their first bytes, whatever the file name says. */
export function imageType(bytes: Uint8Array): "jpg" | "png" | "webp" | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "png";
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  return null;
}

export function createApp(opts: AppOptions) {
  const { db, photoDir, production } = opts;
  mkdirSync(photoDir, { recursive: true });
  const throttle = new LoginThrottle();
  const ipOf = opts.clientIp ?? (() => "local");

  const app = new Hono();

  app.use(
    "*",
    secureHeaders({
      contentSecurityPolicy: {
        defaultSrc: ["'self'"],
        imgSrc: ["'self'", "data:", "blob:"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        fontSrc: ["'self'", "data:"],
        connectSrc: ["'self'"],
        frameAncestors: ["'none'"],
        formAction: ["'self'"],
      },
      crossOriginEmbedderPolicy: false,
    }),
  );

  app.onError((err, c) => {
    if (err instanceof HttpError) return c.json({ error: err.message }, err.status);
    console.error(err);
    return c.json({ error: "Erreur du serveur. Réessaie dans un instant." }, 500);
  });

  /* ---------- Public ---------- */

  app.get("/api/catalogue", c => c.json({ products: store.listProducts(db), settings: store.getSettings(db) }));

  app.get("/api/produits/:slug", c => {
    const product = store.getProduct(db, { slug: c.req.param("slug") });
    if (!product) throw new HttpError(404, "Ce maillot n’est plus en vente.");
    return c.json({ product });
  });

  app.post("/api/panier", async c => c.json(store.quote(db, parse(cartInput, await jsonBody(c)))));

  /* ---------- Admin ---------- */

  const secureCookie = { httpOnly: true, sameSite: "Strict", secure: production, path: "/" } as const;

  app.get("/api/admin/session", c =>
    c.json({ connected: sessionValid(db, getCookie(c, COOKIE)), configured: adminConfigured(db) }),
  );

  app.post("/api/admin/connexion", async c => {
    const ip = ipOf(c);
    const wait = throttle.blockedFor(ip);
    if (wait > 0) {
      throw new HttpError(429, `Trop d’essais. Réessaie dans ${Math.ceil(wait / 60_000)} min.`);
    }
    const { password } = parse(z.object({ password: z.string().max(200) }), await jsonBody(c));
    const token = login(db, password);
    if (!token) {
      throttle.fail(ip);
      throw new HttpError(401, "Mot de passe incorrect.");
    }
    throttle.succeed(ip);
    setCookie(c, COOKIE, token, { ...secureCookie, maxAge: SESSION_MAX_AGE });
    return c.json({ connected: true });
  });

  app.use("/api/admin/*", async (c, next) => {
    const path = c.req.path;
    if (path === "/api/admin/session" || path === "/api/admin/connexion") return next();
    if (!sessionValid(db, getCookie(c, COOKIE))) throw new HttpError(401, "Connecte-toi pour continuer.");
    if (c.req.method !== "GET" && c.req.header(ADMIN_HEADER) !== "1") {
      throw new HttpError(403, "Requête refusée.");
    }
    return next();
  });

  app.post("/api/admin/deconnexion", c => {
    logout(db, getCookie(c, COOKIE));
    deleteCookie(c, COOKIE, secureCookie);
    return c.json({ connected: false });
  });

  app.get("/api/admin/produits", c => c.json({ products: store.listProducts(db, { includeHidden: true }) }));

  app.get("/api/admin/produits/:id", c => {
    const product = store.getProduct(db, { id: idParam(c) }, { includeHidden: true });
    if (!product) throw new HttpError(404, "Ce maillot n’existe plus.");
    return c.json({ product });
  });

  app.post("/api/admin/produits", async c => {
    const product = store.createProduct(db, parse(productInput, await jsonBody(c)));
    return c.json({ product }, 201);
  });

  app.put("/api/admin/produits/:id", async c => {
    const product = store.updateProduct(db, idParam(c), parse(productInput, await jsonBody(c)));
    if (!product) throw new HttpError(404, "Ce maillot n’existe plus.");
    return c.json({ product });
  });

  app.delete("/api/admin/produits/:id", c => {
    const files = store.deleteProduct(db, idParam(c));
    if (!files) throw new HttpError(404, "Ce maillot n’existe plus.");
    for (const f of files) rmSync(join(photoDir, f), { force: true });
    return c.json({ deleted: true });
  });

  app.post("/api/admin/produits/:id/photos", async c => {
    const id = idParam(c);
    if (!store.productExists(db, id)) throw new HttpError(404, "Ce maillot n’existe plus.");
    const length = Number(c.req.header("content-length") ?? 0);
    if (length > MAX_PHOTO_BYTES + 64 * 1024) throw new HttpError(413, "Photo trop lourde (8 Mo maximum).");
    const body = await c.req.parseBody();
    const file = body["photo"];
    const view = parse(z.enum(["recto", "verso", "detail"]), body["view"]) as View;
    if (!(file instanceof File)) throw new HttpError(400, "Aucune photo reçue.");
    if (file.size > MAX_PHOTO_BYTES) throw new HttpError(413, "Photo trop lourde (8 Mo maximum).");
    const bytes = new Uint8Array(await file.arrayBuffer());
    const ext = imageType(bytes);
    if (!ext) throw new HttpError(415, "Format refusé : envoie une photo JPEG, PNG ou WebP.");
    const name = `${id}-${randomBytes(8).toString("hex")}.${ext}`;
    writeFileSync(join(photoDir, name), bytes);
    store.addPhoto(db, id, name, view);
    return c.json({ product: store.getProduct(db, { id }, { includeHidden: true }) }, 201);
  });

  app.delete("/api/admin/produits/:id/photos/:photo", c => {
    const id = idParam(c);
    const file = store.deletePhoto(db, id, idParam(c, "photo"));
    if (!file) throw new HttpError(404, "Cette photo n’existe plus.");
    rmSync(join(photoDir, file), { force: true });
    return c.json({ product: store.getProduct(db, { id }, { includeHidden: true }) });
  });

  app.get("/api/admin/reglages", c => c.json({ settings: store.getSettings(db) }));

  app.put("/api/admin/reglages", async c => {
    const settings = parse(settingsInput, await jsonBody(c));
    store.saveSettings(db, settings);
    return c.json({ settings });
  });

  app.all("/api/*", () => {
    throw new HttpError(404, "Adresse inconnue.");
  });

  return app;
}
