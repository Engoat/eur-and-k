import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { formatPrice } from "../../shared/catalogue.ts";
import { useCatalogue } from "../lib/catalogue.ts";
import { lineView, useCart } from "../lib/panier.tsx";
import { Link, navigate, useLocation } from "../lib/router.tsx";
import { Logo } from "./Logo.tsx";

export function Cadre({ children }: { children: ReactNode }) {
  const { settings } = useCatalogue();
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#contenu" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 btn btn-marine">
        Aller au contenu
      </a>
      {settings.banner && (
        <p className="bg-marine px-4 py-2 text-center text-sm font-semibold text-white">{settings.banner}</p>
      )}
      <Entete />
      <main id="contenu" className="flex-1">
        {children}
      </main>
      <Pied />
      <TiroirPanier />
    </div>
  );
}

function Recherche({ className = "" }: { className?: string }) {
  const { path, search } = useLocation();
  const current = new URLSearchParams(search).get("q") ?? "";
  const [value, setValue] = useState(current);
  useEffect(() => setValue(current), [current]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams(path === "/" ? search : "");
    if (value.trim()) params.set("q", value.trim());
    else params.delete("q");
    const qs = params.toString();
    navigate(`/${qs ? `?${qs}` : ""}`);
    requestAnimationFrame(() => document.getElementById("catalogue")?.scrollIntoView());
  };

  return (
    <form role="search" onSubmit={submit} className={className}>
      <label htmlFor="recherche" className="sr-only">
        Chercher un maillot
      </label>
      <div className="relative">
        <svg viewBox="0 0 24 24" className="pointer-events-none absolute top-1/2 left-3 h-5 w-5 -translate-y-1/2 text-gris" aria-hidden="true">
          <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <input
          id="recherche"
          type="search"
          value={value}
          onChange={e => setValue(e.target.value)}
          placeholder="Club, pays, saison…"
          className="champ pl-10"
          autoComplete="off"
        />
      </div>
    </form>
  );
}

function BoutonPanier() {
  const { count, setOpen, pulse } = useCart();
  return (
    <button
      id="bouton-panier"
      type="button"
      onClick={() => setOpen(true)}
      className="btn btn-marine shrink-0 rounded-full px-4"
      aria-label={`Ouvrir le panier, ${count} article${count > 1 ? "s" : ""}`}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
        <path d="M6 7h12l-1 13H7L6 7Z M9 7a3 3 0 0 1 6 0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      </svg>
      <span className="hidden sm:inline">Panier</span>
      <span
        key={pulse}
        className={`grid h-6 min-w-6 place-items-center rounded-full bg-white px-1.5 text-sm text-marine ${pulse ? "rebond" : ""}`}
      >
        {count}
      </span>
    </button>
  );
}

function Entete() {
  return (
    <header className="sticky top-0 z-30 border-b border-trait bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3 sm:px-6">
        <Link href="/" aria-label="Eur and K, accueil" className="shrink-0">
          <span className="sm:hidden">
            <Logo compact />
          </span>
          <span className="hidden sm:inline">
            <Logo />
          </span>
        </Link>
        <Recherche className="min-w-0 flex-1 md:max-w-md md:mx-auto" />
        <BoutonPanier />
      </div>
    </header>
  );
}

function Pied() {
  const { settings } = useCatalogue();
  return (
    <footer className="mt-20 bg-marine text-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <span className="text-2xl font-[860] italic [font-stretch:118%]">Eur and K</span>
          <p className="mt-3 max-w-sm text-white/80">
            Maillots de football rétro et actuels, clubs et sélections. Chaque pièce est photographiée devant et dos.
          </p>
        </div>
        <nav aria-label="Informations">
          <h2 className="font-bold">La boutique</h2>
          <ul className="mt-3 space-y-2 text-white/85">
            <li>
              <Link href="/infos#livraison" className="hover:underline">
                Livraison
              </Link>
            </li>
            <li>
              <Link href="/infos#retours" className="hover:underline">
                Retours
              </Link>
            </li>
            <li>
              <Link href="/infos#tailles" className="hover:underline">
                Guide des tailles
              </Link>
            </li>
          </ul>
        </nav>
        {(settings.contactEmail || settings.instagram) && (
          <div>
            <h2 className="font-bold">Une question sur un maillot ?</h2>
            <ul className="mt-3 space-y-2 text-white/85">
              {settings.contactEmail && (
                <li>
                  <a href={`mailto:${settings.contactEmail}`} className="hover:underline">
                    {settings.contactEmail}
                  </a>
                </li>
              )}
              {settings.instagram && (
                <li>
                  <a href={settings.instagram} rel="noopener noreferrer" target="_blank" className="hover:underline">
                    Instagram
                  </a>
                </li>
              )}
            </ul>
          </div>
        )}
      </div>
    </footer>
  );
}

function TiroirPanier() {
  const cart = useCart();
  const { lines, open, setOpen, quote, quoteError } = cart;
  const panel = useRef<HTMLDivElement>(null);
  const { path } = useLocation();

  useEffect(() => setOpen(false), [path, setOpen]);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      previous?.focus();
    };
  }, [open, setOpen]);

  if (!open) return null;
  const short = lines.some(l => lineView(l, quote).available < l.quantity);

  return (
    <div className="fixed inset-0 z-40">
      <div className="voile absolute inset-0 bg-marine-deep/50" onClick={() => setOpen(false)} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="titre-panier"
        tabIndex={-1}
        className="tiroir absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-white shadow-2xl outline-none"
      >
        <div className="flex items-center justify-between border-b border-trait px-5 py-4">
          <h2 id="titre-panier" className="titre text-3xl">
            Ton panier
          </h2>
          <button type="button" onClick={() => setOpen(false)} className="btn btn-texte no-underline" aria-label="Fermer le panier">
            <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-start gap-4 p-6">
            <p className="text-lg">Ton panier est vide.</p>
            <button type="button" className="btn btn-plein" onClick={() => setOpen(false)}>
              Voir les maillots
            </button>
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y divide-trait overflow-y-auto px-5">
              {lines.map(l => (
                <LignePanier key={l.variantId} line={l} />
              ))}
            </ul>
            <div className="space-y-3 border-t border-trait bg-ciel-soft px-5 py-5">
              {quoteError && <p className="text-sm text-brique">{quoteError}</p>}
              {short && (
                <p className="text-sm text-brique">
                  Une taille n’a plus assez de stock : le total ne compte que les pièces disponibles.
                </p>
              )}
              <Total label="Sous-total" value={quote?.subtotal} />
              <Total
                label="Livraison"
                value={quote?.shipping}
                hint={quote && quote.shipping === 0 && quote.subtotal > 0 ? "Offerte" : undefined}
              />
              <Total label="Total" value={quote?.total} strong />
              <Link href="/commande" className="btn btn-plein w-full">
                Passer commande
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function Total({ label, value, strong, hint }: { label: string; value?: number; strong?: boolean; hint?: string }) {
  return (
    <div className={`flex items-baseline justify-between ${strong ? "text-lg font-bold" : ""}`}>
      <span>{label}</span>
      <span>{value === undefined ? "…" : (hint ?? formatPrice(value))}</span>
    </div>
  );
}

function LignePanier({ line }: { line: import("../lib/panier.tsx").CartLine }) {
  const { quote, setQuantity, remove } = useCart();
  const view = lineView(line, quote);
  return (
    <li className="flex gap-4 py-4">
      <Link href={`/maillot/${line.slug}`} className="photo-maillot h-24 w-20 shrink-0 overflow-hidden rounded">
        {line.photo && <img src={line.photo} alt="" className="h-full w-full object-cover" />}
      </Link>
      <div className="min-w-0 flex-1">
        <p className="font-bold">{line.team}</p>
        <p className="text-sm text-gris">{line.name}</p>
        <div className="mt-2 flex items-center gap-3">
          <span className="etiquette etiquette-mini" aria-label={`Taille ${line.size}`}>
            {line.size}
          </span>
          <div className="flex items-center rounded border border-trait">
            <button
              type="button"
              className="h-8 w-8 text-lg"
              onClick={() => setQuantity(line.variantId, line.quantity - 1)}
              aria-label={`Retirer un ${line.team} ${line.size}`}
            >
              −
            </button>
            <span className="w-6 text-center" aria-live="polite">
              {line.quantity}
            </span>
            <button
              type="button"
              className="h-8 w-8 text-lg disabled:opacity-30"
              onClick={() => setQuantity(line.variantId, line.quantity + 1)}
              disabled={view.available < line.quantity + 1 && quote !== null}
              aria-label={`Ajouter un ${line.team} ${line.size}`}
            >
              +
            </button>
          </div>
        </div>
        {view.available < line.quantity && (
          <p className="mt-1 text-sm text-brique">
            {view.available === 0 ? "Plus disponible dans cette taille." : `Plus que ${view.available} en stock.`}
          </p>
        )}
      </div>
      <div className="flex flex-col items-end justify-between">
        <span className="font-bold">{formatPrice(view.total)}</span>
        <button type="button" className="text-sm text-gris underline" onClick={() => remove(line.variantId)}>
          Retirer
        </button>
      </div>
    </li>
  );
}
