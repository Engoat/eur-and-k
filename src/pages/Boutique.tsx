import { useMemo, type CSSProperties, type PointerEvent } from "react";
import { SIZES, formatPrice, totalStock, type Product } from "../../shared/catalogue.ts";
import { useCatalogue } from "../lib/catalogue.ts";
import { calme, useApparition, useProgression, useVitesseDefilement } from "../lib/mouvement.ts";
import { Link, navigate, useLocation, useTitle } from "../lib/router.tsx";
import { Portant } from "../ui/Portant.tsx";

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

/** The first year of a season: "1992-93" → 1992, "2026" → 2026. */
const annee = (season: string) => Number(season.match(/\d{4}/)?.[0] ?? 0);

export function Boutique() {
  useTitle("");
  useVitesseDefilement();
  const { products, error, retry } = useCatalogue();
  const { search } = useLocation();
  const filters = readFilters(search);
  const set = (patch: Partial<Filters>) => writeFilters({ ...filters, ...patch });

  const countries = useMemo(
    () => [...new Set((products ?? []).map(p => p.country))].sort((a, b) => a.localeCompare(b, "fr")),
    [products],
  );
  const shown = useMemo(() => (products ? applyFilters(products, filters) : []), [products, search]); // eslint-disable-line react-hooks/exhaustive-deps
  const enStock = useMemo(() => (products ?? []).filter(p => totalStock(p) > 0), [products]);
  const vitrine = useMemo(
    () => [...enStock].sort((a, b) => Number(b.featured) - Number(a.featured)).slice(0, 9),
    [enStock],
  );
  const active =
    filters.q || filters.collection || filters.equipe || filters.pays || filters.taille ? true : false;
  // filtered views go straight to the catalogue; the show is for the front door
  const accueil = !active;

  return (
    <>
      {accueil && <Accroche vitrine={vitrine} />}
      {accueil && enStock.length > 2 && <Defile products={enStock} />}
      {accueil && enStock.length > 2 && <Epoques products={enStock} />}

      <section id="catalogue" aria-labelledby="titre-catalogue" className="mx-auto max-w-7xl scroll-mt-24 px-4 pt-20 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="titre-catalogue" className="titre text-5xl sm:text-7xl">
            {filters.collection === "retro" ? "Maillots rétro" : filters.collection === "actuel" ? "Maillots actuels" : "Tout le portant"}
          </h2>
          {products && (
            <p className="text-gris" aria-live="polite">
              {shown.length} maillot{shown.length > 1 ? "s" : ""}
              {filters.q && <> pour « {filters.q} »</>}
            </p>
          )}
        </div>

        <div className="mt-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:gap-6">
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

        <fieldset className="mt-5 flex flex-wrap items-center gap-2">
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
          <ul className="grille mt-10" data-vu="">
            {Array.from({ length: 8 }, (_, i) => (
              <li key={i} aria-hidden="true">
                <div className="photo-maillot aspect-[4/5] animate-pulse rounded-xl" />
                <div className="mt-3 h-4 w-2/3 rounded bg-ciel-soft" />
              </li>
            ))}
          </ul>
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
          <Grille key={search}>
            {shown.map((p, i) => (
              <CarteMaillot key={p.id} product={p} index={i} eager={i < 4} highlight={filters.taille} />
            ))}
          </Grille>
        )}
      </section>
    </>
  );
}

function Grille({ children }: { children: React.ReactNode }) {
  const ref = useApparition<HTMLUListElement>(0.05);
  return (
    <ul ref={ref} className="grille mt-10">
      {children}
    </ul>
  );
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
    <div role="radiogroup" aria-label={label} className="segment">
      {options.map(([v, text]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)}>
          {text}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ the front door */

/** The wordmark, one letter at a time: each one stretches out to the logo's width, then answers the pointer. */
function Mot({ texte, className = "" }: { texte: string; className?: string }) {
  return (
    <span className={`mot ${className}`} aria-label={texte} role="img">
      {[...texte].map((c, i) => (
        <span key={i} aria-hidden="true" style={{ "--i": i } as CSSProperties}>
          {c === " " ? " " : c}
        </span>
      ))}
    </span>
  );
}

function Accroche({ vitrine }: { vitrine: Product[] }) {
  return (
    <section className="accroche" aria-labelledby="titre-accroche">
      {vitrine.length > 0 && <Portant products={vitrine} />}
      <div className="relative mx-auto max-w-7xl px-4 pb-16 sm:px-6 md:pb-24">
        <h1 id="titre-accroche" className="accroche__titre">
          <Mot texte="Eur and K" />
        </h1>
        <div className="accroche__pied">
          <p className="max-w-md text-lg text-white/85">
            Maillots de foot rétro et actuels, clubs et sélections. Chaque pièce est photographiée devant et dos,
            avec son état et les tailles qui restent.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/?collection=retro" className="btn btn-blanc">
              Les rétro
            </Link>
            <Link href="/?collection=actuel" className="btn btn-contour-blanc">
              Les actuels
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

/** A band of clubs and seasons that runs along, leaning and hurrying with the page's scroll. */
function Defile({ products }: { products: Product[] }) {
  const items = products.map(p => `${p.team} ${p.season}`);
  const piste = [...items, ...items];
  return (
    <div className="defile" aria-hidden="true">
      <div className="defile__penche">
      <div className="defile__piste">
        {piste.map((t, i) => (
          <span key={i}>
            {t}
            <svg viewBox="0 0 20 20" className="defile__point">
              <path d="M10 0 L12.5 7.5 L20 10 L12.5 12.5 L10 20 L7.5 12.5 L0 10 L7.5 7.5 Z" fill="currentColor" />
            </svg>
          </span>
        ))}
      </div>
      </div>
    </div>
  );
}

/** One digit of the year counter: a strip of 0 to 9 that rolls to its value. */
function Chiffre({ valeur }: { valeur: number }) {
  return (
    <span className="chiffre" aria-hidden="true">
      <span style={{ transform: `translateY(${-valeur * 10}%)` }}>
        {Array.from({ length: 10 }, (_, d) => (
          <span key={d}>{d}</span>
        ))}
      </span>
    </span>
  );
}

/**
 * "One era, one jersey": while the page scrolls through this tall section, the year rolls like a
 * kit-room counter and the jersey of that year takes its place on the wall.
 */
function Epoques({ products }: { products: Product[] }) {
  const ordre = useMemo(() => [...products].sort((a, b) => annee(a.season) - annee(b.season)), [products]);
  const { ref, k } = useProgression<HTMLElement>();
  const i = Math.min(ordre.length - 1, Math.floor(k * ordre.length * 0.999));
  const p = ordre[i];
  const an = annee(p.season);
  const chiffres = String(an).padStart(4, "0").split("").map(Number);
  const reduit = calme();

  return (
    <section
      ref={ref}
      className="epoques"
      style={{ height: reduit ? "auto" : `${ordre.length * 62 + 60}vh` }}
      aria-labelledby="titre-epoques"
    >
      <div className={reduit ? "epoques__fixe epoques__fixe--calme" : "epoques__fixe"}>
        <div className="mx-auto grid h-full max-w-7xl items-center gap-8 px-4 sm:px-6 md:grid-cols-[1.15fr_1fr]">
          <div>
            <h2 id="titre-epoques" className="titre text-3xl text-white sm:text-4xl">
              Une époque, un maillot
            </h2>
            <p className="annee" aria-live="polite">
              <span className="sr-only">{an}</span>
              {chiffres.map((c, j) => (
                <Chiffre key={j} valeur={c} />
              ))}
            </p>
            <p className="mt-2 text-2xl font-bold text-white">
              {p.team}
              <span className="ml-3 font-normal text-white/70">{p.name}</span>
            </p>
            <Link href={`/maillot/${p.slug}`} className="btn btn-blanc mt-6">
              Voir ce maillot, {formatPrice(p.price)}
            </Link>
            <ol className="epoques__frise" aria-hidden="true">
              {ordre.map((q, j) => (
                <li key={q.id} data-on={j === i ? "" : undefined} data-passe={j < i ? "" : undefined} />
              ))}
            </ol>
          </div>
          <div className="epoques__mur">
            {ordre.map((q, j) => {
              const photo = q.photos.find(x => x.view === "recto") ?? q.photos[0];
              return (
                <Link
                  key={q.id}
                  href={`/maillot/${q.slug}`}
                  className="epoques__cadre"
                  data-etat={j === i ? "la" : j < i ? "passe" : "avenir"}
                  style={{ "--tilt": `${(j % 2 ? 1 : -1) * (2 + (j % 3))}deg` } as CSSProperties}
                  tabIndex={j === i ? 0 : -1}
                  aria-hidden={j === i ? undefined : true}
                >
                  {photo && <img src={photo.url} alt={photo.alt} loading="lazy" />}
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ catalogue cards */

/** The card leans toward the pointer; hovered, it turns over to show the back of the jersey. */
function incline(e: PointerEvent<HTMLElement>) {
  if (e.pointerType !== "mouse") return;
  const el = e.currentTarget, r = el.getBoundingClientRect();
  el.style.setProperty("--rx", `${((e.clientY - r.top) / r.height - 0.5) * -10}deg`);
  el.style.setProperty("--ry", `${((e.clientX - r.left) / r.width - 0.5) * 12}deg`);
}
function redresse(e: PointerEvent<HTMLElement>) {
  e.currentTarget.style.setProperty("--rx", "0deg");
  e.currentTarget.style.setProperty("--ry", "0deg");
}

export function CarteMaillot({
  product: p,
  eager,
  highlight,
  index = 0,
}: {
  product: Product;
  eager?: boolean;
  highlight?: string;
  index?: number;
}) {
  const front = p.photos.find(x => x.view === "recto") ?? p.photos[0];
  const back = p.photos.find(x => x.view === "verso");
  const soldOut = totalStock(p) === 0;
  return (
    <li style={{ "--i": Math.min(index, 12) } as CSSProperties}>
      <Link href={`/maillot/${p.slug}`} className="carte group block">
        <div className="carte__scene" onPointerMove={incline} onPointerLeave={redresse}>
          <div className={`carte__volte ${back ? "carte__volte--dos" : ""}`}>
            <div className="carte__face photo-maillot">
              {front ? (
                <img
                  src={front.url}
                  alt={front.alt}
                  loading={eager ? "eager" : "lazy"}
                  style={{ viewTransitionName: `photo-${p.id}` }}
                  className={soldOut ? "opacity-60" : ""}
                />
              ) : (
                <span className="grid h-full place-items-center text-sm text-gris">Photo à venir</span>
              )}
            </div>
            {back && (
              <div className="carte__face carte__face--dos photo-maillot">
                <img src={back.url} alt="" loading="lazy" />
                <span className="carte__dos-mention">Le dos</span>
              </div>
            )}
          </div>
          {soldOut ? (
            <span className="carte__badge bg-white text-encre">Épuisé</span>
          ) : p.oldPrice ? (
            <span className="carte__badge bg-brique text-white">−{Math.round((1 - p.price / p.oldPrice) * 100)} %</span>
          ) : null}
        </div>
        <div className="mt-4">
          <h3 className="carte__nom">{p.team}</h3>
          <p className="text-sm text-gris">
            {p.name}, {p.season}
          </p>
          <p className="mt-1 flex items-baseline gap-2">
            <span className="text-lg font-bold">{formatPrice(p.price)}</span>
            {p.oldPrice && <s className="text-sm text-gris">{formatPrice(p.oldPrice)}</s>}
          </p>
          {!soldOut && (
            <p
              className="mt-2 flex flex-wrap gap-1"
              aria-label={`Tailles en stock : ${p.variants
                .filter(v => v.stock > 0)
                .map(v => v.size)
                .join(", ")}`}
            >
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
