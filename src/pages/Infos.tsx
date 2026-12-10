import { useEffect } from "react";
import { formatPrice } from "../../shared/catalogue.ts";
import { useCatalogue } from "../lib/catalogue.ts";
import { useLocation, useTitle } from "../lib/router.tsx";

export function Infos() {
  useTitle("Livraison, retours et tailles");
  const { settings } = useCatalogue();
  const { path } = useLocation();

  useEffect(() => {
    const id = location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView();
  }, [path]);

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="titre text-5xl">Livraison, retours et tailles</h1>

      <section id="livraison" className="mt-12 scroll-mt-24">
        <h2 className="text-2xl font-bold">Livraison</h2>
        <p className="mt-3">
          {settings.shippingPrice === 0
            ? "La livraison est offerte."
            : `La livraison coûte ${formatPrice(settings.shippingPrice)}`}
          {settings.shippingPrice > 0 && settings.freeShippingFrom !== null
            ? `, offerte dès ${formatPrice(settings.freeShippingFrom)} d’achat.`
            : settings.shippingPrice > 0
              ? "."
              : ""}
        </p>
        {settings.shippingInfo && <p className="mt-3 whitespace-pre-line">{settings.shippingInfo}</p>}
      </section>

      <section id="retours" className="mt-12 scroll-mt-24">
        <h2 className="text-2xl font-bold">Retours</h2>
        <p className="mt-3 whitespace-pre-line">
          {settings.returnsInfo ||
            "Les conditions de retour seront publiées ici avant l’ouverture du paiement en ligne."}
        </p>
      </section>

      <section id="tailles" className="mt-12 scroll-mt-24">
        <h2 className="text-2xl font-bold">Guide des tailles</h2>
        <p className="mt-3">
          Une taille M de 1990 et une taille M de 2026 n’ont pas les mêmes mesures. Avant de choisir, compare avec un
          maillot qui te va :
        </p>
        <ol className="mt-4 list-decimal space-y-2 pl-6">
          <li>Pose-le à plat, sans l’étirer.</li>
          <li>Mesure la largeur d’une aisselle à l’autre.</li>
          <li>Mesure la longueur, du haut de l’épaule jusqu’en bas.</li>
        </ol>
        <p className="mt-4">
          Les mesures du maillot en vente figurent dans sa description quand elles sont connues. Sinon, demande-les
          avant de commander.
        </p>
      </section>
    </div>
  );
}
