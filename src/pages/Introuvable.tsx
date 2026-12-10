import { Link, useTitle } from "../lib/router.tsx";

export function Introuvable({ message = "Cette page n’existe pas." }: { message?: string }) {
  useTitle("Page introuvable");
  return (
    <div className="mx-auto max-w-3xl px-4 py-20 sm:px-6">
      <h1 className="titre text-5xl">Hors-jeu</h1>
      <p className="mt-4 text-lg">{message}</p>
      <Link href="/" className="btn btn-plein mt-8">
        Voir les maillots en vente
      </Link>
    </div>
  );
}
