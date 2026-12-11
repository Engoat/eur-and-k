import { useEffect, useRef, useState } from "react";
import { CONDITIONS, TEAM_KINDS, VIEWS, formatPrice, type Product } from "../../shared/catalogue.ts";
import { api, ApiError } from "../lib/api.ts";
import { useCatalogue } from "../lib/catalogue.ts";
import { envol } from "../lib/mouvement.ts";
import { useCart } from "../lib/panier.tsx";
import { Link, useTitle } from "../lib/router.tsx";
import { Introuvable } from "./Introuvable.tsx";

export function Fiche({ slug }: { slug: string }) {
  const { products } = useCatalogue();
  const fromList = products?.find(p => p.slug === slug) ?? null;
  const [product, setProduct] = useState<Product | null>(fromList);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    setMissing(false);
    setError(null);
    api
      .product(slug)
      .then(r => live && setProduct(r.product))
      .catch((e: ApiError) => {
        if (!live) return;
        if (e.status === 404) setMissing(true);
        else setError(e.message);
      });
    return () => {
      live = false;
    };
  }, [slug]);

  useTitle(product ? `${product.team} ${product.season}, ${product.name.toLowerCase()}` : "");

  if (missing) return <Introuvable message="Ce maillot n’est plus en vente." />;
  if (error && !product) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <p>{error}</p>
      </div>
    );
  }
  if (!product) {
    return (
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-10 sm:px-6 md:grid-cols-2" aria-busy="true">
        <div className="photo-maillot aspect-[4/5] animate-pulse rounded-md" />
      </div>
    );
  }
  return <FicheContenu key={product.id} product={product} />;
}

/**
 * The jersey on its stand: drag it sideways to turn it round (front, back), or pick a view below.
 * Let go, it settles on the nearest side. The front photo is the one that grew out of the
 * catalogue card (same view-transition name).
 */
function Vitrine({ p, choix, onChoix, photoRef }: { p: Product; choix: number; onChoix: (i: number) => void; photoRef: React.RefObject<HTMLDivElement | null> }) {
  const recto = p.photos.find(x => x.view === "recto") ?? p.photos[0];
  const verso = p.photos.find(x => x.view === "verso");
  const autre = p.photos[choix] && p.photos[choix] !== recto && p.photos[choix] !== verso ? p.photos[choix] : null;
  const [angle, setAngle] = useState(0);
  const [glisse, setGlisse] = useState(false);
  const depart = useRef<{ x: number; a: number; moved: boolean } | null>(null);

  // a view picked below turns the jersey to it
  useEffect(() => {
    if (p.photos[choix] === verso) setAngle(a => Math.round((a - 180) / 360) * 360 + 180);
    else if (p.photos[choix] === recto) setAngle(a => Math.round(a / 360) * 360);
  }, [choix]); // eslint-disable-line react-hooks/exhaustive-deps

  const tournable = !!verso && !autre;
  const down = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!tournable) return;
    depart.current = { x: e.clientX, a: angle, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = depart.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (Math.abs(dx) > 4) d.moved = true;
    setGlisse(true);
    setAngle(d.a + dx * 0.6);
  };
  const up = () => {
    const d = depart.current;
    depart.current = null;
    setGlisse(false);
    // a tap without dragging turns it over
    const target = d && !d.moved ? Math.round(angle / 180) * 180 + 180 : Math.round(angle / 180) * 180;
    setAngle(target);
    const dos = Math.round(target / 180) % 2 !== 0;
    const i = p.photos.indexOf((dos ? verso : recto)!);
    if (i >= 0) onChoix(i);
  };

  return (
    <div
      className="vitrine"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      ref={photoRef}
      aria-label={tournable ? "Faire glisser pour tourner le maillot" : undefined}
    >
      <div className={`vitrine__volte ${glisse ? "" : "vitrine__volte--anime"}`} style={{ transform: `rotateY(${angle}deg)` }}>
        <div className="vitrine__face photo-maillot">
          {autre ? (
            <img src={autre.url} alt={autre.alt} />
          ) : recto ? (
            <img src={recto.url} alt={recto.alt} style={{ viewTransitionName: `photo-${p.id}` }} />
          ) : (
            <div className="grid h-full place-items-center text-gris">Photo à venir</div>
          )}
        </div>
        {verso && !autre && (
          <div className="vitrine__face vitrine__face--dos photo-maillot">
            <img src={verso.url} alt={verso.alt} />
          </div>
        )}
      </div>
      {tournable && (
        <span className="vitrine__aide" aria-hidden="true">
          <svg viewBox="0 0 24 24" className="h-4 w-4">
            <path d="M4 12h16M8 8l-4 4 4 4M16 8l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Glisse pour voir le dos
        </span>
      )}
    </div>
  );
}

function FicheContenu({ product: p }: { product: Product }) {
  const { add, setOpen } = useCart();
  const { settings } = useCatalogue();
  const [photo, setPhoto] = useState(0);
  const available = p.variants.filter(v => v.stock > 0);
  const [size, setSize] = useState<number | null>(available.length === 1 ? available[0].id : null);
  const [warn, setWarn] = useState(false);
  const chosen = p.variants.find(v => v.id === size);
  const vitrine = useRef<HTMLDivElement>(null);

  const addToCart = () => {
    if (!chosen) {
      setWarn(true);
      return;
    }
    // the jersey flies from its stand into the cart, which bounces when it lands
    const face = vitrine.current?.querySelector<HTMLElement>(".vitrine__face") ?? null;
    envol(face, document.getElementById("bouton-panier"), () => {
      add({
        variantId: chosen.id,
        slug: p.slug,
        name: `${p.name}, ${p.season}`,
        team: p.team,
        size: chosen.size,
        price: p.price,
        photo: p.photos[0]?.url ?? null,
      });
      // the counter bounces, then the drawer opens on the cart
      window.setTimeout(() => setOpen(true), 380);
    });
  };

  let n = 0;
  const pas = () => ({ "--i": n++ }) as React.CSSProperties;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 md:py-14">
      <nav aria-label="Fil d’Ariane" className="text-sm text-gris">
        <Link href="/" className="underline">
          Maillots
        </Link>
        <span aria-hidden="true"> / </span>
        <Link href={`/?collection=${p.collection}`} className="underline">
          {p.collection === "retro" ? "Rétro" : "Actuels"}
        </Link>
        <span aria-hidden="true"> / </span>
        <span aria-current="page">{p.team}</span>
      </nav>

      <div className="mt-6 grid gap-10 md:grid-cols-[1.1fr_1fr] lg:gap-20">
        <div>
          <Vitrine p={p} choix={photo} onChoix={setPhoto} photoRef={vitrine} />
          {p.photos.length > 1 && (
            <div className="mt-4 flex gap-3" role="group" aria-label="Choisir la vue">
              {p.photos.map((ph, i) => (
                <button
                  key={ph.id}
                  type="button"
                  onClick={() => setPhoto(i)}
                  aria-pressed={i === photo}
                  className={`photo-maillot w-20 overflow-hidden rounded-lg border-2 transition ${
                    i === photo ? "-translate-y-1 border-marine" : "border-transparent hover:border-trait"
                  }`}
                >
                  <img src={ph.url} alt="" className="aspect-[4/5] w-full object-cover" />
                  <span className="block bg-white py-0.5 text-xs font-semibold">{VIEWS[ph.view]}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="fiche-entree">
          <p className="font-semibold text-action" style={pas()}>
            {p.teamKind === "club" ? `Club, ${p.country}` : TEAM_KINDS.selection}
          </p>
          <h1 className="titre mt-2 text-6xl sm:text-7xl" style={pas()}>
            {p.team}
          </h1>
          <p className="mt-3 text-xl" style={pas()}>
            {p.name}, saison {p.season}
          </p>
          <p className="mt-5 flex items-baseline gap-3" style={pas()}>
            <span className="text-4xl font-extrabold [font-stretch:108%]">{formatPrice(p.price)}</span>
            {p.oldPrice && (
              <>
                <s className="text-lg text-gris">{formatPrice(p.oldPrice)}</s>
                <span className="font-bold text-brique">−{Math.round((1 - p.price / p.oldPrice) * 100)} %</span>
              </>
            )}
          </p>

          <fieldset className="coutures mt-8" style={pas()}>
            <legend className="font-bold">
              Taille{chosen ? ` : ${chosen.size}` : ""}
            </legend>
            {p.variants.length === 0 ? (
              <p className="mt-2 text-gris">Aucune taille renseignée pour ce maillot.</p>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label="Taille">
                {p.variants.map((v, i) => (
                  <button
                    key={v.id}
                    type="button"
                    role="radio"
                    className="etiquette"
                    style={{ "--i": i } as React.CSSProperties}
                    aria-checked={size === v.id}
                    disabled={v.stock === 0}
                    aria-label={v.stock === 0 ? `${v.size}, épuisé` : v.size}
                    onClick={() => {
                      setSize(v.id);
                      setWarn(false);
                    }}
                  >
                    {v.size}
                  </button>
                ))}
              </div>
            )}
            {chosen && chosen.stock <= 2 && (
              <p className="mt-3 text-sm font-semibold text-brique">
                {chosen.stock === 1 ? "Dernière pièce dans cette taille." : "Plus que 2 pièces dans cette taille."}
              </p>
            )}
            {warn && (
              <p className="mt-3 text-sm font-semibold text-brique" role="alert">
                Choisis une taille pour ajouter le maillot au panier.
              </p>
            )}
            <Link href="/infos#tailles" className="mt-3 inline-block text-sm text-action underline">
              Guide des tailles
            </Link>
          </fieldset>

          <div style={pas()}>
            <button
              type="button"
              className="btn btn-plein mt-6 w-full sm:w-auto sm:min-w-72"
              onClick={addToCart}
              disabled={available.length === 0}
            >
              {available.length === 0 ? "Épuisé" : "Ajouter au panier"}
            </button>
          </div>

          <dl className="mt-10 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 border-t border-trait pt-6" style={pas()}>
            <dt className="text-gris">Saison</dt>
            <dd>{p.season}</dd>
            {p.condition && (
              <>
                <dt className="text-gris">État</dt>
                <dd>{CONDITIONS[p.condition]}</dd>
              </>
            )}
            {p.maker && (
              <>
                <dt className="text-gris">Équipementier</dt>
                <dd>{p.maker}</dd>
              </>
            )}
            <dt className="text-gris">Livraison</dt>
            <dd>
              {settings.shippingPrice === 0 ? "Offerte" : formatPrice(settings.shippingPrice)}
              {settings.freeShippingFrom !== null && settings.shippingPrice > 0 && (
                <>, offerte dès {formatPrice(settings.freeShippingFrom)}</>
              )}
            </dd>
          </dl>

          {p.description && (
            <p className="mt-6 max-w-prose whitespace-pre-line" style={pas()}>
              {p.description}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
