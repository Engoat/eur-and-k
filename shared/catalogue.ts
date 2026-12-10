import { z } from "zod";

// No runtime code generation: the shop's Content-Security-Policy forbids eval.
z.config({ jitless: true });

/** Every amount is an integer number of euro cents: no floating point anywhere. */
export type Cents = number;

export const SIZES = ["XS", "S", "M", "L", "XL", "XXL"] as const;
export type Size = (typeof SIZES)[number];

export const COLLECTIONS = { retro: "Rétro", actuel: "Actuel" } as const;
export type Collection = keyof typeof COLLECTIONS;

export const TEAM_KINDS = { club: "Club", selection: "Sélection" } as const;
export type TeamKind = keyof typeof TEAM_KINDS;

export const CONDITIONS = {
  neuf: "Neuf avec étiquette",
  tres_bon: "Très bon état",
  bon: "Bon état",
  correct: "État correct",
} as const;
export type Condition = keyof typeof CONDITIONS;

export const VIEWS = { recto: "Devant", verso: "Dos", detail: "Détail" } as const;
export type View = keyof typeof VIEWS;

export interface Variant {
  id: number;
  size: Size;
  stock: number;
}

export interface Photo {
  id: number;
  url: string;
  view: View;
  alt: string;
}

export interface Product {
  id: number;
  slug: string;
  name: string;
  collection: Collection;
  teamKind: TeamKind;
  team: string;
  country: string;
  season: string;
  maker: string;
  condition: Condition | null;
  description: string;
  price: Cents;
  oldPrice: Cents | null;
  published: boolean;
  featured: boolean;
  variants: Variant[];
  photos: Photo[];
  createdAt: string;
}

export interface Settings {
  banner: string;
  shippingPrice: Cents;
  freeShippingFrom: Cents | null;
  shippingInfo: string;
  returnsInfo: string;
  contactEmail: string;
  instagram: string;
  paymentMessage: string;
}

export const DEFAULT_SETTINGS: Settings = {
  banner: "",
  shippingPrice: 590,
  freeShippingFrom: null,
  shippingInfo: "",
  returnsInfo: "",
  contactEmail: "",
  instagram: "",
  paymentMessage:
    "Le paiement en ligne n’est pas encore ouvert. Ton panier reste enregistré sur cet appareil.",
};

/* ---------- Validation of admin input (shared by the form and the server) ---------- */

const text = (max: number) => z.string().trim().max(max);

export const productInput = z.object({
  name: text(120).min(2, "Donne un nom d’au moins 2 caractères."),
  collection: z.enum(["retro", "actuel"]),
  teamKind: z.enum(["club", "selection"]),
  team: text(80).min(2, "Indique le club ou la sélection."),
  country: text(60).min(2, "Indique le pays."),
  season: text(20).min(4, "Indique la saison, par exemple 1998-99."),
  maker: text(40),
  condition: z.enum(["neuf", "tres_bon", "bon", "correct"]).nullable(),
  description: text(2000),
  price: z.number().int().min(100, "Le prix minimum est 1 €.").max(100_000_00),
  oldPrice: z.number().int().min(100).max(100_000_00).nullable(),
  published: z.boolean(),
  featured: z.boolean(),
  variants: z
    .array(z.object({ size: z.enum(SIZES), stock: z.number().int().min(0).max(9999) }))
    .refine(v => new Set(v.map(x => x.size)).size === v.length, "Une taille apparaît deux fois."),
});
export type ProductInput = z.infer<typeof productInput>;

export const settingsInput = z.object({
  banner: text(140),
  shippingPrice: z.number().int().min(0).max(100_00),
  freeShippingFrom: z.number().int().min(0).max(10_000_00).nullable(),
  shippingInfo: text(1000),
  returnsInfo: text(1000),
  contactEmail: z.union([z.literal(""), z.email("Adresse e-mail invalide.")]),
  instagram: z.union([z.literal(""), z.url("Lien invalide.").startsWith("https://")]),
  paymentMessage: text(300).min(10),
});

export const cartInput = z.object({
  lines: z
    .array(z.object({ variantId: z.number().int().positive(), quantity: z.number().int().min(1).max(10) }))
    .max(50),
});
export type CartInput = z.infer<typeof cartInput>;

export interface QuoteLine {
  variantId: number;
  productSlug: string;
  name: string;
  size: Size;
  photo: string | null;
  unitPrice: Cents;
  quantity: number;
  /** Quantity actually orderable: lowered when the stock is smaller than asked. */
  available: number;
  lineTotal: Cents;
}

export interface Quote {
  lines: QuoteLine[];
  /** Variant ids sent by the browser that no longer exist or are unpublished. */
  removed: number[];
  subtotal: Cents;
  shipping: Cents;
  total: Cents;
  paymentOpen: false;
  paymentMessage: string;
}

/* ---------- Helpers ---------- */

const euro = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
const euroRound = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});

/** "49 €" for round prices, "49,90 €" otherwise. */
export function formatPrice(cents: Cents): string {
  return cents % 100 === 0 ? euroRound.format(cents / 100) : euro.format(cents / 100);
}

/** Parses what someone types in a price field ("49,90", "49.9", "49 €") into cents. */
export function parsePrice(raw: string): Cents | null {
  const clean = raw.replace(/[\s€  ]/g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  return Math.round(Number(clean) * 100);
}

export function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}

export function shippingFor(subtotal: Cents, settings: Pick<Settings, "shippingPrice" | "freeShippingFrom">) {
  if (subtotal === 0) return 0;
  if (settings.freeShippingFrom !== null && subtotal >= settings.freeShippingFrom) return 0;
  return settings.shippingPrice;
}

export function totalStock(p: Pick<Product, "variants">): number {
  return p.variants.reduce((n, v) => n + v.stock, 0);
}
