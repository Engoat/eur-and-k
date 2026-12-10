import { Admin } from "./admin/Admin.tsx";
import { Boutique } from "./pages/Boutique.tsx";
import { Commande } from "./pages/Commande.tsx";
import { Fiche } from "./pages/Fiche.tsx";
import { Infos } from "./pages/Infos.tsx";
import { Introuvable } from "./pages/Introuvable.tsx";
import { CartProvider } from "./lib/panier.tsx";
import { match, useLocation } from "./lib/router.tsx";
import { Cadre } from "./ui/Cadre.tsx";

export function App() {
  const { path } = useLocation();
  if (path === "/admin" || path.startsWith("/admin/")) return <Admin />;

  const fiche = match("/maillot/:slug", path);
  const page =
    path === "/" ? (
      <Boutique />
    ) : fiche ? (
      <Fiche slug={fiche.slug} />
    ) : path === "/commande" ? (
      <Commande />
    ) : path === "/infos" ? (
      <Infos />
    ) : (
      <Introuvable />
    );

  return (
    <CartProvider>
      <Cadre>{page}</Cadre>
    </CartProvider>
  );
}
