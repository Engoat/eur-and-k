import type { CartInput, Product, ProductInput, Quote, Settings } from "../../shared/catalogue.ts";

export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function call<T>(path: string, init: RequestInit = {}, admin = false): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData)) headers.set("content-type", "application/json");
  if (admin && init.method && init.method !== "GET") headers.set("x-eurandk-admin", "1");
  let res: Response;
  try {
    res = await fetch(path, { ...init, headers, credentials: "same-origin" });
  } catch {
    throw new ApiError(0, "Pas de connexion au serveur. Vérifie ta connexion et réessaie.");
  }
  const body = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new ApiError(res.status, body.error ?? "Erreur inattendue.");
  return body as T;
}

const json = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) });

export const api = {
  catalogue: () => call<{ products: Product[]; settings: Settings }>("/api/catalogue"),
  product: (slug: string) => call<{ product: Product }>(`/api/produits/${encodeURIComponent(slug)}`),
  quote: (cart: CartInput) => call<Quote>("/api/panier", json("POST", cart)),
};

export const adminApi = {
  session: () => call<{ connected: boolean; configured: boolean }>("/api/admin/session"),
  login: (password: string) => call<{ connected: true }>("/api/admin/connexion", json("POST", { password })),
  logout: () => call("/api/admin/deconnexion", { method: "POST" }, true),
  products: () => call<{ products: Product[] }>("/api/admin/produits"),
  product: (id: number) => call<{ product: Product }>(`/api/admin/produits/${id}`),
  create: (p: ProductInput) => call<{ product: Product }>("/api/admin/produits", json("POST", p), true),
  update: (id: number, p: ProductInput) => call<{ product: Product }>(`/api/admin/produits/${id}`, json("PUT", p), true),
  remove: (id: number) => call(`/api/admin/produits/${id}`, { method: "DELETE" }, true),
  addPhoto: (id: number, file: File, view: string) => {
    const form = new FormData();
    form.set("photo", file);
    form.set("view", view);
    return call<{ product: Product }>(`/api/admin/produits/${id}/photos`, { method: "POST", body: form }, true);
  },
  removePhoto: (id: number, photo: number) =>
    call<{ product: Product }>(`/api/admin/produits/${id}/photos/${photo}`, { method: "DELETE" }, true),
  settings: () => call<{ settings: Settings }>("/api/admin/reglages"),
  saveSettings: (s: Settings) => call<{ settings: Settings }>("/api/admin/reglages", json("PUT", s), true),
};
