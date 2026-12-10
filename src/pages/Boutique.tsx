import { useMemo } from "react";
import { SIZES, formatPrice, totalStock, type Product } from "../../shared/catalogue.ts";
import { useCatalogue } from "../lib/catalogue.ts";
import { Link, navigate, useLocation, useTitle } from "../lib/router.tsx";

type Sort = "nouveautes" | "prix-croissant" | "prix-decroissant";

interface Filters {
  q: string;
  collection: "" | "retro" | "actuel";
  equipe: "" | "club" | "selection";
  pays: string;
  taille: string;
  tri: Sort;
}

function readFilters(search: string): Filters {
  const p = new URLSearchParams(search);
  const pick = <T extends string>(key: string, allowed: readonly T[], fallback: T): T => {
    const v = p.get(key) as T | null;
    return v && allowed.includes(v) ? v : fallback;
  };
  return {
    q: p.get("q") ?? "",
    collection: pick("collection", ["", "retro", "actuel"] as const, ""),
    equipe: pick("equipe", ["", "club", "selection"] as const, ""),
    pays: p.get("pays") ?? "",
    taille: pick("taille", ["", ...SIZES] as const, ""),
    tri: pick("tri", ["nouveautes", "prix-croissant", "prix-decroissant"] as const, "nouveautes"),
  };
}

function writeFilters(f: Filters) {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  if (f.collection) p.set("collection", f.collection);
  if (f.equipe) p.set("equipe", f.equipe);
  if (f.pays) p.set("pays", f.pays);
  if (f.taille) p.set("taille", f.taille);
  if (f.tri !== "nouveautes") p.set("tri", f.tri);
  const qs = p.toString();
  const y = window.scrollY;
  navigate(qs ? `/?${qs}` : "/", { replace: true });
  window.scrollTo(0, y);
}

const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

export function applyFilters(products: Product[], f: Filters): Product[] {
  const words = fold(f.q).split(/\s+/).filter(Boolean);
  const out = products.filter(p => {
    if (f.collection && p.collection !== f.collection) return false;
    if (f.equipe && p.teamKind !== f.equipe) return false;
    if (f.pays && p.country !== f.pays) return false;
    if (f.taille && !p.variants.some(v => v.size === f.taille && v.stock > 0)) return false;
    if (words.length) {
      const hay = fold(`${p.team} ${p.country} ${p.season} ${p.name} ${p.maker}`);
      if (!words.every(w => hay.includes(w))) return false;
    }
    return true;
  });
  const inStock = (p: Product) => (totalStock(p) > 0 ? 0 : 1);
  if (f.tri === "prix-croissant") out.sort((a, b) => inStock(a) - inStock(b) || a.price - b.price);
  else if (f.tri === "prix-decroissant") out.sort((a, b) => inStock(a) - inStock(b) || b.price - a.price);
  else out.sort((a, b) => inStock(a) - inStock(b));
  return out;
}

export function Boutique() {
  useTitle("");
  const { products, error, retry } = useCatalogue();
  const { search } = useLocation();
  const filters = readFilters(search);
  const set = (patch: Partial<Filters>) => writeFilters({ ...filters, ...patch });

  const countries = useMemo(
    () => [...new Set((products ?? []).map(p => p.country))].sort((a, b) => a.localeCompare(b, "fr")),
    [products],
  );
  const shown = useMemo(() => (products ? applyFilters(products, filters) : []), [products, search]); // eslint-disable-line react-hooks/exhaustive-deps
  const active =
    filters.q || filters.collection || filters.equipe || filters.pays || filters.taille ? true : false;

  return (
    <>
      <Accroche />
      <section id="catalogue" aria-labelledby="titre-catalogue" className="mx-auto max-w-7xl scroll-mt-24 px-4 pt-14 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="titre-catalogue" className="titre text-4xl sm:text-5xl">
            {filters.collection === "retro" ? "Maillots rétro" : filters.collection === "actuel" ? "Maillots actuels" : "Tous les maillots"}
          </h2>
          {products && (
            <p className="text-gris" aria-live="polite">
              {shown.length} maillot{shown.length > 1 ? "s" : ""}
              {filters.q && <> pour « {filters.q} »</>}
            </p>
          )}
        </div>

        <div className="mt-6 flex flex-col gap-4 border-y border-trait py-4 lg:flex-row lg:items-center lg:gap-6">
          <Segment
            label="Collection"
            value={filters.collection}
            options={[
              ["", "Tout"],
              ["retro", "Rétro"],
              ["actuel", "Actuels"],
            ]}
            onChange={v => set({ collection: v as Filters["collection"] })}
          />
          <Segment
            label="Équipe"
            value={filters.equipe}
            options={[
              ["", "Toutes"],
              ["club", "Clubs"],
              ["selection", "Sélections"],
            ]}
            onChange={v => set({ equipe: v as Filters["equipe"] })}
          />
          <div className="flex flex-wrap gap-3 lg:ml-auto">
            <label className="flex items-center gap-2">
              <span className="text-sm font-semibold">Pays</span>
              <select className="champ min-h-10 w-auto py-1.5" value={filters.pays} onChange={e => set({ pays: e.target.value })}>
                <option value="">Tous</option>
                {countries.map(c => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2">
              <span className="text-sm font-semibold">Trier</span>
              <select
                className="champ min-h-10 w-auto py-1.5"
                value={filters.tri}
                onChange={e => set({ tri: e.target.value as Sort })}
              >
                <option value="nouveautes">Nouveautés</option>
                <option value="prix-croissant">Prix croissant</option>
                <option value="prix-decroissant">Prix décroissant</option>
              </select>
            </label>
          </div>
        </div>

        <fieldset className="mt-4 flex flex-wrap items-center gap-2">
          <legend className="sr-only">Taille disponible</legend>
          <span className="mr-1 text-sm font-semibold" aria-hidden="true">
            Ta taille
          </span>
          {SIZES.map(s => (
            <button
              key={s}
              type="button"
              className="etiquette"
              aria-pressed={filters.taille === s}
              onClick={() => set({ taille: filters.taille === s ? "" : s })}
            >
              {s}
            </button>
          ))}
          {active && (
            <button
              type="button"
              className="btn btn-texte ml-auto"
              onClick={() => writeFilters({ q: "", collection: "", equipe: "", pays: "", taille: "", tri: filters.tri })}
            >
              Effacer les filtres
            </button>
          )}
        </fieldset>

        {error ? (
          <div className="mt-10 rounded-md border border-brique/40 p-6">
            <p>Le catalogue ne s’est pas chargé : {error}</p>
            <button type="button" className="btn btn-contour mt-4" onClick={retry}>
              Recharger le catalogue
            </button>
          </div>
        ) : !products ? (
          <Grille>
            {Array.from({ length: 8 }, (_, i) => (
              <li key={i} aria-hidden="true">
                <div className="photo-maillot aspect-[4/5] animate-pulse rounded-md" />
                <div className="mt-3 h-4 w-2/3 rounded bg-ciel-soft" />
              </li>
            ))}
          </Grille>
        ) : shown.length === 0 ? (
          <div className="mt-10 max-w-lg">
            <p className="text-lg">
              {products.length === 0
                ? "Les premiers maillots arrivent bientôt."
                : "Aucun maillot ne correspond à ces filtres."}
            </p>
            {active && (
              <p className="mt-2 text-gris">
                Retire un filtre ou cherche un autre club, un pays ou une saison.
              </p>
            )}
          </div>
        ) : (
          <Grille>
            {shown.map((p, i) => (
              <CarteMaillot key={p.id} product={p} eager={i < 4} highlight={filters.taille} />
            ))}
          </Grille>
        )}
      </section>
    </>
  );
}

function Grille({ children }: { children: React.ReactNode }) {
  return <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 md:grid-cols-3 xl:grid-cols-4">{children}</ul>;
}

function Segment({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: [string, string][];
  onChange: (v: string) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-md bg-ciel-soft p-1">
      {options.map(([v, text]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(v)}
          className={`min-h-10 flex-1 rounded px-4 text-sm font-semibold transition-colors sm:flex-none ${
            value === v ? "bg-marine text-white" : "text-marine hover:bg-white"
          }`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

function Accroche() {
  return (
    <section className="relative overflow-hidden bg-[#d9e8f3]">
      <img
        src="/marque/hero.webp"
        alt="Trois maillots rétro pliés : bleu, jaune à col vert, blanc à manches rouges"
        className="absolute inset-y-0 right-0 hidden h-full w-auto max-w-none object-cover [mask-image:linear-gradient(to_right,transparent,black_22%)] md:block md:left-[18%] lg:left-[26%]"
        fetchPriority="high"
      />
      <div className="relative mx-auto max-w-7xl px-4 py-12 sm:px-6 md:py-24 lg:py-28">
        <div className="max-w-xl">
          <h1 className="titre text-display">Maillots de foot rétro et actuels</h1>
          <p className="mt-5 max-w-md text-lg text-encre/85">
            Clubs et sélections, photographiés devant et dos, avec leur état et les tailles encore en stock.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/?collection=retro" className="btn btn-plein">
              Voir les maillots rétro
            </Link>
            <Link href="/?collection=actuel" className="btn btn-contour bg-white/70">
              Voir les actuels
            </Link>
          </div>
        </div>
      </div>
      <img
        src="/marque/hero.webp"
        alt=""
        className="block aspect-[16/10] w-full object-cover object-[78%_50%] md:hidden"
      />
    </section>
  );
}

export function CarteMaillot({ product: p, eager, highlight }: { product: Product; eager?: boolean; highlight?: string }) {
  const front = p.photos.find(x => x.view === "recto") ?? p.photos[0];
  const back = p.photos.find(x => x.view === "verso");
  const soldOut = totalStock(p) === 0;
  return (
    <li>
      <Link href={`/maillot/${p.slug}`} className="group block">
        <div className="photo-maillot relative aspect-[4/5] overflow-hidden rounded-md">
          {front ? (
            <>
              <img
                src={front.url}
                alt={front.alt}
                loading={eager ? "eager" : "lazy"}
                className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${back ? "group-hover:opacity-0" : ""} ${soldOut ? "opacity-60" : ""}`}
              />
              {back && (
                <img
                  src={back.url}
                  alt=""
                  loading="lazy"
                  className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                />
              )}
            </>
          ) : (
            <span className="absolute inset-0 grid place-items-center text-sm text-gris">Photo à venir</span>
          )}
          {soldOut ? (
            <span className="absolute top-3 left-3 rounded bg-white px-2 py-1 text-xs font-bold text-encre">Épuisé</span>
          ) : p.oldPrice ? (
            <span className="absolute top-3 left-3 rounded bg-brique px-2 py-1 text-xs font-bold text-white">
              −{Math.round((1 - p.price / p.oldPrice) * 100)} %
            </span>
          ) : null}
        </div>
        <div className="mt-3">
          <h3 className="leading-tight font-bold group-hover:underline">{p.team}</h3>
          <p className="text-sm text-gris">
            {p.name}, {p.season}
          </p>
          <p className="mt-1 flex items-baseline gap-2">
            <span className="text-lg font-bold">{formatPrice(p.price)}</span>
            {p.oldPrice && <s className="text-sm text-gris">{formatPrice(p.oldPrice)}</s>}
          </p>
          {!soldOut && (
            <p className="mt-2 flex flex-wrap gap-1" aria-label={`Tailles en stock : ${p.variants.filter(v => v.stock > 0).map(v => v.size).join(", ")}`}>
              {p.variants
                .filter(v => v.stock > 0)
                .map(v => (
                  <span
                    key={v.id}
                    aria-hidden="true"
                    className="etiquette etiquette-mini"
                    {...(highlight === v.size ? { "aria-pressed": true } : {})}
                  >
                    {v.size}
                  </span>
                ))}
            </p>
          )}
        </div>
      </Link>
    </li>
  );
}
