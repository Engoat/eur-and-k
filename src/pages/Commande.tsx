import { useEffect } from "react";
import { formatPrice } from "../../shared/catalogue.ts";
import { useCatalogue } from "../lib/catalogue.ts";
import { lineView, useCart } from "../lib/panier.tsx";
import { Link, useTitle } from "../lib/router.tsx";
import { Total } from "../ui/Cadre.tsx";

export function Commande() {
  useTitle("Commande");
  const { lines, quote, quoteError, refresh } = useCart();
  const { settings } = useCatalogue();
  useEffect(refresh, [refresh]);

  if (lines.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <h1 className="titre text-5xl">Commande</h1>
        <p className="mt-6 text-lg">Ton panier est vide.</p>
        <Link href="/" className="btn btn-plein mt-6">
          Voir les maillots
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-4 py-10 sm:px-6 md:grid-cols-[1.3fr_1fr] md:py-14">
      <section aria-labelledby="titre-recap">
        <h1 className="titre text-5xl">Commande</h1>
        <h2 id="titre-recap" className="mt-8 text-lg font-bold">
          Ce que tu as choisi
        </h2>
        <ul className="mt-3 divide-y divide-trait border-y border-trait">
          {lines.map(l => {
            const v = lineView(l, quote);
            return (
              <li key={l.variantId} className="flex items-center gap-4 py-4">
                <div className="photo-maillot h-20 w-16 shrink-0 overflow-hidden rounded">
                  {l.photo && <img src={l.photo} alt="" className="h-full w-full object-cover" />}
                </div>
                <div className="flex-1">
                  <p className="font-bold">{l.team}</p>
                  <p className="text-sm text-gris">
                    {l.name}, taille {l.size}, quantité {l.quantity}
                  </p>
                  {v.available < l.quantity && (
                    <p className="text-sm text-brique">
                      {v.available === 0 ? "Plus disponible dans cette taille." : `Seulement ${v.available} en stock.`}
                    </p>
                  )}
                </div>
                <span className="font-bold">{formatPrice(v.total)}</span>
              </li>
            );
          })}
        </ul>
        <div className="mt-4 max-w-sm space-y-2 md:ml-auto">
          {quoteError && <p className="text-sm text-brique">{quoteError}</p>}
          <Total label="Sous-total" value={quote?.subtotal} />
          <Total
            label="Livraison"
            value={quote?.shipping}
            hint={quote && quote.shipping === 0 ? "Offerte" : undefined}
          />
          <Total label="Total" value={quote?.total} strong />
        </div>
      </section>

      <aside aria-labelledby="titre-paiement" className="self-start rounded-md border-2 border-marine p-6 md:mt-[5.5rem]">
        <h2 id="titre-paiement" className="titre text-3xl">
          Paiement indisponible
        </h2>
        <p className="mt-4">{quote?.paymentMessage ?? settings.paymentMessage}</p>
        {(settings.contactEmail || settings.instagram) && (
          <p className="mt-4">
            Pour réserver un maillot dès maintenant, écris-nous
            {settings.contactEmail && (
              <>
                {" "}
                à{" "}
                <a className="font-semibold text-action underline" href={`mailto:${settings.contactEmail}`}>
                  {settings.contactEmail}
                </a>
              </>
            )}
            {settings.contactEmail && settings.instagram ? " ou" : ""}
            {settings.instagram && (
              <>
                {" "}
                sur{" "}
                <a className="font-semibold text-action underline" href={settings.instagram} target="_blank" rel="noopener noreferrer">
                  Instagram
                </a>
              </>
            )}
            .
          </p>
        )}
        <button type="button" className="btn btn-plein mt-6 w-full" disabled>
          Payer {quote ? formatPrice(quote.total) : ""}
        </button>
        <Link href="/" className="btn btn-texte mt-3 w-full">
          Continuer mes achats
        </Link>
      </aside>
    </div>
  );
}
