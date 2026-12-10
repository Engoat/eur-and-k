import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { formatPrice, totalStock, type Product } from "../../shared/catalogue.ts";
import { adminApi, ApiError } from "../lib/api.ts";
import { forgetCatalogue } from "../lib/catalogue.ts";
import { Link, match, navigate, useLocation, useTitle } from "../lib/router.tsx";
import { Logo } from "../ui/Logo.tsx";
import { Formulaire } from "./Formulaire.tsx";
import { Reglages } from "./Reglages.tsx";

type Session = { connected: boolean; configured: boolean };

export function Admin() {
  const [session, setSession] = useState<Session | null>(null);
  const { path } = useLocation();

  useEffect(() => {
    adminApi.session().then(setSession, () => setSession({ connected: false, configured: true }));
  }, []);

  /** Any 401 from a page means the session ended: show the sign-in screen again. */
  const onExpired = useCallback(() => setSession(s => (s ? { ...s, connected: false } : s)), []);

  if (!session) return null;
  if (!session.connected) return <Connexion configured={session.configured} onDone={() => setSession({ connected: true, configured: true })} />;

  const edit = match("/admin/maillot/:id", path);
  let page: ReactNode;
  if (path === "/admin/reglages") page = <Reglages onExpired={onExpired} />;
  else if (edit) page = <Formulaire id={edit.id === "nouveau" ? null : Number(edit.id)} onExpired={onExpired} />;
  else page = <Liste onExpired={onExpired} />;

  return (
    <div className="min-h-dvh bg-ciel-soft">
      <header className="border-b border-trait bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
          <Logo compact />
          <nav aria-label="Administration" className="flex gap-1">
            <Onglet href="/admin" current={path === "/admin" || !!edit}>
              Maillots
            </Onglet>
            <Onglet href="/admin/reglages" current={path === "/admin/reglages"}>
              Réglages
            </Onglet>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <a href="/" target="_blank" className="btn btn-texte">
              Voir la boutique
            </a>
            <button
              type="button"
              className="btn btn-contour min-h-10"
              onClick={() => adminApi.logout().finally(onExpired)}
            >
              Se déconnecter
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">{page}</main>
    </div>
  );
}

function Onglet({ href, current, children }: { href: string; current: boolean; children: ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className={`rounded px-3 py-2 font-semibold ${current ? "bg-marine text-white" : "text-marine hover:bg-ciel-soft"}`}
    >
      {children}
    </Link>
  );
}

function Connexion({ configured, onDone }: { configured: boolean; onDone: () => void }) {
  useTitle("Administration");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await adminApi.login(password);
      onDone();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-dvh place-items-center bg-ciel-soft px-4">
      <div className="w-full max-w-sm rounded-md bg-white p-8 shadow-sm">
        <Logo />
        <h1 className="mt-6 text-2xl font-bold">Administration</h1>
        {configured ? (
          <form onSubmit={submit} className="mt-6">
            <label htmlFor="mdp" className="libelle">
              Mot de passe
            </label>
            <input
              id="mdp"
              type="password"
              className="champ"
              value={password}
              onChange={e => setPassword(e.target.value)}
              autoComplete="current-password"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "erreur-mdp" : undefined}
              required
              autoFocus
            />
            {error && (
              <p id="erreur-mdp" className="mt-2 text-sm text-brique">
                {error}
              </p>
            )}
            <button type="submit" className="btn btn-plein mt-6 w-full" disabled={busy || !password}>
              {busy ? "Connexion…" : "Se connecter"}
            </button>
          </form>
        ) : (
          <p className="mt-4">
            Aucun mot de passe n’est encore choisi. Sur l’ordinateur qui fait tourner la boutique, lance{" "}
            <code className="rounded bg-ciel-soft px-1">npm run mot-de-passe</code>, puis recharge cette page.
          </p>
        )}
      </div>
    </div>
  );
}

function Liste({ onExpired }: { onExpired: () => void }) {
  useTitle("Maillots");
  const [products, setProducts] = useState<Product[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    adminApi.products().then(
      r => setProducts(r.products),
      (e: ApiError) => (e.status === 401 ? onExpired() : setError(e.message)),
    );
  }, [onExpired]);

  const togglePublished = async (p: Product) => {
    try {
      const { product } = await adminApi.update(p.id, { ...toInput(p), published: !p.published });
      setProducts(ps => ps?.map(x => (x.id === p.id ? product : x)) ?? null);
      forgetCatalogue();
    } catch (e) {
      if ((e as ApiError).status === 401) onExpired();
      else setError((e as Error).message);
    }
  };

  const q = query.trim().toLowerCase();
  const shown = (products ?? []).filter(
    p => !q || `${p.team} ${p.season} ${p.name} ${p.country}`.toLowerCase().includes(q),
  );

  return (
    <>
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="titre text-4xl">Maillots</h1>
        {products && (
          <span className="text-gris">
            {products.filter(p => p.published).length} en ligne sur {products.length}
          </span>
        )}
        <Link href="/admin/maillot/nouveau" className="btn btn-plein ml-auto">
          Ajouter un maillot
        </Link>
      </div>
      {error && <p className="mt-4 text-brique">{error}</p>}
      {products && products.length > 0 && (
        <input
          type="search"
          className="champ mt-6 max-w-sm"
          placeholder="Filtrer la liste"
          aria-label="Filtrer la liste des maillots"
          value={query}
          onChange={e => setQuery(e.target.value)}
        />
      )}
      {products && products.length === 0 && (
        <div className="mt-8 rounded-md bg-white p-8">
          <p className="text-lg">Aucun maillot pour l’instant.</p>
          <p className="mt-2 text-gris">
            Ajoute le premier avec ses photos devant et dos : il apparaîtra dans la boutique dès que tu le mets en ligne.
          </p>
        </div>
      )}
      {shown.length > 0 && (
        <div className="mt-6 overflow-x-auto rounded-md bg-white">
          <table className="w-full min-w-[44rem] text-left">
            <thead className="border-b border-trait text-sm text-gris">
              <tr>
                <th className="py-3 pr-2 pl-4 font-semibold">Maillot</th>
                <th className="px-2 font-semibold">Prix</th>
                <th className="px-2 font-semibold">Stock</th>
                <th className="px-2 font-semibold">En ligne</th>
                <th className="px-4">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-trait">
              {shown.map(p => {
                const stock = totalStock(p);
                return (
                  <tr key={p.id}>
                    <td className="py-3 pr-2 pl-4">
                      <div className="flex items-center gap-3">
                        <div className="photo-maillot h-14 w-11 shrink-0 overflow-hidden rounded">
                          {p.photos[0] && <img src={p.photos[0].url} alt="" className="h-full w-full object-cover" />}
                        </div>
                        <div>
                          <p className="font-bold">{p.team}</p>
                          <p className="text-sm text-gris">
                            {p.name}, {p.season}
                            {p.photos.length === 0 && <span className="text-brique">, sans photo</span>}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-2">{formatPrice(p.price)}</td>
                    <td className={`px-2 ${stock === 0 ? "font-semibold text-brique" : ""}`}>
                      {stock === 0 ? "Épuisé" : stock}
                    </td>
                    <td className="px-2">
                      <label className="inline-flex cursor-pointer items-center gap-2">
                        <input
                          type="checkbox"
                          className="h-5 w-5 accent-[var(--color-action)]"
                          checked={p.published}
                          onChange={() => togglePublished(p)}
                        />
                        <span className="sr-only">Mettre {p.team} {p.season} en ligne</span>
                        <span className="text-sm">{p.published ? "Oui" : "Non"}</span>
                      </label>
                    </td>
                    <td className="px-4 text-right">
                      <Link href={`/admin/maillot/${p.id}`} className="btn btn-texte">
                        Modifier
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export function toInput(p: Product) {
  return {
    name: p.name,
    collection: p.collection,
    teamKind: p.teamKind,
    team: p.team,
    country: p.country,
    season: p.season,
    maker: p.maker,
    condition: p.condition,
    description: p.description,
    price: p.price,
    oldPrice: p.oldPrice,
    published: p.published,
    featured: p.featured,
    variants: p.variants.map(v => ({ size: v.size, stock: v.stock })),
  };
}

export function backToList() {
  navigate("/admin");
}
