import { useEffect, useState } from "react";
import { CONDITIONS, TEAM_KINDS, VIEWS, formatPrice, type Product } from "../../shared/catalogue.ts";
import { api, ApiError } from "../lib/api.ts";
import { useCatalogue } from "../lib/catalogue.ts";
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

function FicheContenu({ product: p }: { product: Product }) {
  const { add, setOpen } = useCart();
  const { settings } = useCatalogue();
  const [photo, setPhoto] = useState(0);
  const available = p.variants.filter(v => v.stock > 0);
  const [size, setSize] = useState<number | null>(available.length === 1 ? available[0].id : null);
  const [warn, setWarn] = useState(false);
  const chosen = p.variants.find(v => v.id === size);
  const shown = p.photos[photo];

  const addToCart = () => {
    if (!chosen) {
      setWarn(true);
      return;
    }
    add({
      variantId: chosen.id,
      slug: p.slug,
      name: `${p.name}, ${p.season}`,
      team: p.team,
      size: chosen.size,
      price: p.price,
      photo: p.photos[0]?.url ?? null,
    });
    setOpen(true);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 md:py-12">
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

      <div className="mt-6 grid gap-10 md:grid-cols-[1.1fr_1fr] lg:gap-16">
        <div>
          <div className="photo-maillot aspect-[4/5] overflow-hidden rounded-md">
            {shown ? (
              <img src={shown.url} alt={shown.alt} className="h-full w-full object-cover" />
            ) : (
              <div className="grid h-full place-items-center text-gris">Photo à venir</div>
            )}
          </div>
          {p.photos.length > 1 && (
            <div className="mt-3 flex gap-3" role="group" aria-label="Choisir la vue">
              {p.photos.map((ph, i) => (
                <button
                  key={ph.id}
                  type="button"
                  onClick={() => setPhoto(i)}
                  aria-pressed={i === photo}
                  className={`photo-maillot w-20 overflow-hidden rounded border-2 ${
                    i === photo ? "border-marine" : "border-transparent hover:border-trait"
                  }`}
                >
                  <img src={ph.url} alt="" className="aspect-[4/5] w-full object-cover" />
                  <span className="block bg-white py-0.5 text-xs font-semibold">{VIEWS[ph.view]}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <p className="font-semibold text-action">
            {p.teamKind === "club" ? `Club, ${p.country}` : TEAM_KINDS.selection}
          </p>
          <h1 className="titre mt-2 text-5xl sm:text-6xl">{p.team}</h1>
          <p className="mt-3 text-xl">
            {p.name}, saison {p.season}
          </p>
          <p className="mt-5 flex items-baseline gap-3">
            <span className="text-3xl font-bold">{formatPrice(p.price)}</span>
            {p.oldPrice && (
              <>
                <s className="text-lg text-gris">{formatPrice(p.oldPrice)}</s>
                <span className="font-bold text-brique">−{Math.round((1 - p.price / p.oldPrice) * 100)} %</span>
              </>
            )}
          </p>

          <fieldset className="mt-8">
            <legend className="font-bold">
              Taille{chosen ? ` : ${chosen.size}` : ""}
            </legend>
            {p.variants.length === 0 ? (
              <p className="mt-2 text-gris">Aucune taille renseignée pour ce maillot.</p>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label="Taille">
                {p.variants.map(v => (
                  <button
                    key={v.id}
                    type="button"
                    role="radio"
                    className="etiquette"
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

          <button
            type="button"
            className="btn btn-plein mt-6 w-full sm:w-auto sm:min-w-72"
            onClick={addToCart}
            disabled={available.length === 0}
          >
            {available.length === 0 ? "Épuisé" : "Ajouter au panier"}
          </button>

          <dl className="mt-10 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 border-t border-trait pt-6">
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

          {p.description && <p className="mt-6 max-w-prose whitespace-pre-line">{p.description}</p>}
        </div>
      </div>
    </div>
  );
}
