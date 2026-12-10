import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Quote } from "../../shared/catalogue.ts";
import { api } from "./api.ts";

/**
 * What the browser remembers about the cart. Display fields are a copy taken when the
 * jersey was added, so the drawer shows something at once; the server quote replaces
 * them (price, stock) as soon as it answers.
 */
export interface CartLine {
  variantId: number;
  quantity: number;
  slug: string;
  name: string;
  team: string;
  size: string;
  price: number;
  photo: string | null;
}

const KEY = "eurandk.panier";
const MAX_PER_LINE = 10;

function load(): CartLine[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]") as CartLine[];
    return Array.isArray(raw) ? raw.filter(l => Number.isInteger(l.variantId) && l.quantity > 0) : [];
  } catch {
    return [];
  }
}

interface CartState {
  lines: CartLine[];
  count: number;
  open: boolean;
  setOpen: (open: boolean) => void;
  add: (line: Omit<CartLine, "quantity">) => void;
  setQuantity: (variantId: number, quantity: number) => void;
  remove: (variantId: number) => void;
  quote: Quote | null;
  quoteError: string | null;
  refresh: () => void;
  /** Bumped on each add, so the header counter can bounce. */
  pulse: number;
}

const CartContext = createContext<CartState | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(load);
  const [open, setOpen] = useState(false);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [pulse, setPulse] = useState(0);
  const [stamp, setStamp] = useState(0);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(lines));
    } catch {
      /* private mode: the cart lives for this visit only */
    }
  }, [lines]);

  // Another tab changed the cart.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => e.key === KEY && setLines(load());
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const refresh = useCallback(() => setStamp(s => s + 1), []);

  useEffect(() => {
    if (lines.length === 0) {
      setQuote(null);
      setQuoteError(null);
      return;
    }
    let live = true;
    api
      .quote({ lines: lines.map(l => ({ variantId: l.variantId, quantity: l.quantity })) })
      .then(q => {
        if (!live) return;
        setQuote(q);
        setQuoteError(null);
        if (q.removed.length > 0) setLines(ls => ls.filter(l => !q.removed.includes(l.variantId)));
      })
      .catch((e: Error) => live && setQuoteError(e.message));
    return () => {
      live = false;
    };
  }, [lines, stamp]);

  const add = useCallback((line: Omit<CartLine, "quantity">) => {
    setLines(ls => {
      const hit = ls.find(l => l.variantId === line.variantId);
      if (hit) {
        return ls.map(l =>
          l.variantId === line.variantId ? { ...l, quantity: Math.min(MAX_PER_LINE, l.quantity + 1) } : l,
        );
      }
      return [...ls, { ...line, quantity: 1 }];
    });
    setPulse(p => p + 1);
  }, []);

  const setQuantity = useCallback((variantId: number, quantity: number) => {
    setLines(ls =>
      quantity <= 0
        ? ls.filter(l => l.variantId !== variantId)
        : ls.map(l => (l.variantId === variantId ? { ...l, quantity: Math.min(MAX_PER_LINE, quantity) } : l)),
    );
  }, []);

  const remove = useCallback((variantId: number) => setLines(ls => ls.filter(l => l.variantId !== variantId)), []);

  const value = useMemo<CartState>(
    () => ({
      lines,
      count: lines.reduce((n, l) => n + l.quantity, 0),
      open,
      setOpen,
      add,
      setQuantity,
      remove,
      quote,
      quoteError,
      refresh,
      pulse,
    }),
    [lines, open, add, setQuantity, remove, quote, quoteError, refresh, pulse],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart hors de CartProvider");
  return ctx;
}

/** Stock and price as the server last confirmed them, falling back to the stored copy. */
export function lineView(line: CartLine, quote: Quote | null) {
  const q = quote?.lines.find(l => l.variantId === line.variantId);
  return {
    price: q?.unitPrice ?? line.price,
    available: q?.available ?? line.quantity,
    total: q ? q.lineTotal : line.price * line.quantity,
  };
}
