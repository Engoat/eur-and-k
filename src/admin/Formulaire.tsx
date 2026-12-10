import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  CONDITIONS,
  SIZES,
  VIEWS,
  formatPrice,
  parsePrice,
  productInput,
  type Product,
  type ProductInput,
  type Size,
  type View,
} from "../../shared/catalogue.ts";
import { adminApi, ApiError } from "../lib/api.ts";
import { forgetCatalogue } from "../lib/catalogue.ts";
import { Link, navigate, useTitle } from "../lib/router.tsx";
import { backToList, toInput } from "./Admin.tsx";

interface Draft {
  name: string;
  collection: ProductInput["collection"];
  teamKind: ProductInput["teamKind"];
  team: string;
  country: string;
  season: string;
  maker: string;
  condition: ProductInput["condition"];
  description: string;
  price: string;
  oldPrice: string;
  published: boolean;
  featured: boolean;
  sizes: Record<Size, { on: boolean; stock: string }>;
}

const centsToText = (c: number | null) => (c === null ? "" : (c / 100).toFixed(2).replace(".", ",").replace(/,00$/, ""));

function emptyDraft(): Draft {
  return {
    name: "Maillot domicile",
    collection: "retro",
    teamKind: "club",
    team: "",
    country: "",
    season: "",
    maker: "",
    condition: "tres_bon",
    description: "",
    price: "",
    oldPrice: "",
    published: false,
    featured: false,
    sizes: Object.fromEntries(SIZES.map(s => [s, { on: ["S", "M", "L", "XL"].includes(s), stock: "0" }])) as Draft["sizes"],
  };
}

function fromProduct(p: Product): Draft {
  const i = toInput(p);
  const sizes = Object.fromEntries(SIZES.map(s => [s, { on: false, stock: "0" }])) as Draft["sizes"];
  for (const v of i.variants) sizes[v.size] = { on: true, stock: String(v.stock) };
  return { ...i, price: centsToText(i.price), oldPrice: centsToText(i.oldPrice), sizes };
}

type Errors = Partial<Record<"price" | "oldPrice" | "form", string>>;

function toPayload(d: Draft): { input?: ProductInput; errors: Errors } {
  const errors: Errors = {};
  const price = parsePrice(d.price);
  if (price === null) errors.price = "Écris un prix, par exemple 89 ou 89,90.";
  const oldPrice = d.oldPrice.trim() ? parsePrice(d.oldPrice) : null;
  if (d.oldPrice.trim() && oldPrice === null) errors.oldPrice = "Écris un prix, ou laisse vide.";
  else if (oldPrice !== null && price !== null && oldPrice <= price) {
    errors.oldPrice = "L’ancien prix doit être plus élevé que le prix de vente.";
  }
  if (errors.price || errors.oldPrice) return { errors };
  const raw = {
    ...d,
    price: price!,
    oldPrice,
    variants: SIZES.filter(s => d.sizes[s].on).map(s => ({ size: s, stock: Math.max(0, Number(d.sizes[s].stock) || 0) })),
  };
  const { sizes: _sizes, ...rest } = raw;
  const parsed = productInput.safeParse(rest);
  if (!parsed.success) return { errors: { form: parsed.error.issues[0]?.message } };
  return { input: parsed.data, errors };
}

export function Formulaire({ id, onExpired }: { id: number | null; onExpired: () => void }) {
  const [product, setProduct] = useState<Product | null>(null);
  const [draft, setDraft] = useState<Draft | null>(id === null ? emptyDraft() : null);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  useTitle(id === null ? "Nouveau maillot" : product ? `${product.team} ${product.season}` : "Maillot");

  useEffect(() => {
    if (id === null) {
      setProduct(null);
      setDraft(emptyDraft());
      return;
    }
    adminApi.product(id).then(
      r => {
        setProduct(r.product);
        setDraft(fromProduct(r.product));
      },
      (e: ApiError) => (e.status === 401 ? onExpired() : setErrors({ form: e.message })),
    );
  }, [id, onExpired]);

  const fail = (e: unknown) => {
    if ((e as ApiError).status === 401) onExpired();
    else setErrors({ form: (e as Error).message });
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    const { input, errors: found } = toPayload(draft);
    setErrors(found);
    setNotice(null);
    if (!input) return;
    setSaving(true);
    try {
      if (id === null) {
        const { product: created } = await adminApi.create(input);
        forgetCatalogue();
        navigate(`/admin/maillot/${created.id}`, { replace: true });
        setNotice("Maillot créé. Ajoute maintenant ses photos devant et dos.");
      } else {
        const { product: saved } = await adminApi.update(id, input);
        setProduct(saved);
        setDraft(fromProduct(saved));
        forgetCatalogue();
        setNotice("Modifications enregistrées.");
      }
    } catch (err) {
      fail(err);
    } finally {
      setSaving(false);
    }
  };

  if (!draft) {
    return errors.form ? <p className="text-brique">{errors.form}</p> : null;
  }
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft(d => (d ? { ...d, [key]: value } : d));
  const setSize = (s: Size, patch: Partial<Draft["sizes"][Size]>) =>
    setDraft(d => (d ? { ...d, sizes: { ...d.sizes, [s]: { ...d.sizes[s], ...patch } } } : d));

  return (
    <>
      <Link href="/admin" className="text-action underline">
        Retour aux maillots
      </Link>
      <h1 className="titre mt-3 text-4xl">
        {id === null ? "Nouveau maillot" : `${product?.team ?? ""} ${product?.season ?? ""}`}
      </h1>
      {notice && (
        <p role="status" className="mt-4 rounded border border-pelouse/40 bg-white px-4 py-3 text-pelouse">
          {notice}
        </p>
      )}

      <form onSubmit={save} noValidate className="mt-6 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <Bloc titre="Le maillot">
            <div className="grid gap-4 sm:grid-cols-2">
              <Champ label="Club ou sélection" id="team">
                <input id="team" className="champ" value={draft.team} onChange={e => set("team", e.target.value)} placeholder="Olympique de Marseille" />
              </Champ>
              <Champ label="Type d’équipe" id="teamKind">
                <select id="teamKind" className="champ" value={draft.teamKind} onChange={e => set("teamKind", e.target.value as Draft["teamKind"])}>
                  <option value="club">Club</option>
                  <option value="selection">Sélection nationale</option>
                </select>
              </Champ>
              <Champ label="Pays" id="country">
                <input id="country" className="champ" value={draft.country} onChange={e => set("country", e.target.value)} placeholder="France" />
              </Champ>
              <Champ label="Saison" id="season" aide="Par exemple 1992-93 pour un club, 1998 pour une sélection.">
                <input id="season" className="champ" value={draft.season} onChange={e => set("season", e.target.value)} placeholder="1992-93" />
              </Champ>
              <Champ label="Nom du maillot" id="name">
                <input id="name" className="champ" value={draft.name} onChange={e => set("name", e.target.value)} />
              </Champ>
              <Champ label="Collection" id="collection">
                <select id="collection" className="champ" value={draft.collection} onChange={e => set("collection", e.target.value as Draft["collection"])}>
                  <option value="retro">Rétro</option>
                  <option value="actuel">Actuel</option>
                </select>
              </Champ>
              <Champ label="État" id="condition">
                <select
                  id="condition"
                  className="champ"
                  value={draft.condition ?? ""}
                  onChange={e => set("condition", (e.target.value || null) as Draft["condition"])}
                >
                  <option value="">Non précisé</option>
                  {Object.entries(CONDITIONS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </Champ>
              <Champ label="Équipementier" id="maker" aide="Facultatif.">
                <input id="maker" className="champ" value={draft.maker} onChange={e => set("maker", e.target.value)} />
              </Champ>
            </div>
            <Champ label="Description" id="description" aide="Mesures à plat (largeur, longueur), défauts éventuels, flocage.">
              <textarea id="description" rows={5} className="champ" value={draft.description} onChange={e => set("description", e.target.value)} />
            </Champ>
          </Bloc>

          <Bloc titre="Tailles et stock">
            <p className="text-sm text-gris">Coche les tailles proposées et indique combien de pièces tu as.</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {SIZES.map(s => (
                <div key={s} className={`flex items-center gap-3 rounded border p-2 ${draft.sizes[s].on ? "border-marine bg-white" : "border-trait"}`}>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      className="h-5 w-5 accent-[var(--color-marine)]"
                      checked={draft.sizes[s].on}
                      onChange={e => setSize(s, { on: e.target.checked })}
                    />
                    <span className="w-9 font-bold">{s}</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    inputMode="numeric"
                    aria-label={`Stock en taille ${s}`}
                    className="champ min-h-9 py-1"
                    value={draft.sizes[s].stock}
                    disabled={!draft.sizes[s].on}
                    onChange={e => setSize(s, { stock: e.target.value })}
                  />
                </div>
              ))}
            </div>
          </Bloc>

          {product && <Photos product={product} onChange={setProduct} onError={fail} />}
        </div>

        <div className="space-y-6">
          <Bloc titre="Prix">
            <Champ label="Prix de vente (€)" id="price" erreur={errors.price}>
              <input
                id="price"
                className="champ"
                inputMode="decimal"
                value={draft.price}
                onChange={e => set("price", e.target.value)}
                aria-invalid={errors.price ? true : undefined}
                placeholder="89"
              />
            </Champ>
            <Champ label="Ancien prix (€)" id="oldPrice" aide="Facultatif : s’affiche barré, avec la réduction." erreur={errors.oldPrice}>
              <input
                id="oldPrice"
                className="champ"
                inputMode="decimal"
                value={draft.oldPrice}
                onChange={e => set("oldPrice", e.target.value)}
                aria-invalid={errors.oldPrice ? true : undefined}
              />
            </Champ>
          </Bloc>

          <Bloc titre="Visibilité">
            <label className="flex items-start gap-3">
              <input type="checkbox" className="mt-1 h-5 w-5 accent-[var(--color-action)]" checked={draft.published} onChange={e => set("published", e.target.checked)} />
              <span>
                <span className="font-semibold">En ligne</span>
                <span className="block text-sm text-gris">Visible dans la boutique.</span>
              </span>
            </label>
            <label className="flex items-start gap-3">
              <input type="checkbox" className="mt-1 h-5 w-5 accent-[var(--color-action)]" checked={draft.featured} onChange={e => set("featured", e.target.checked)} />
              <span>
                <span className="font-semibold">En tête du catalogue</span>
                <span className="block text-sm text-gris">Passe avant les autres dans l’ordre « Nouveautés ».</span>
              </span>
            </label>
          </Bloc>

          {errors.form && (
            <p role="alert" className="rounded border border-brique/40 bg-white px-4 py-3 text-brique">
              {errors.form}
            </p>
          )}
          <button type="submit" className="btn btn-plein w-full" disabled={saving}>
            {saving ? "Enregistrement…" : id === null ? "Créer le maillot" : "Enregistrer"}
          </button>
          {product && <Suppression product={product} onError={fail} />}
        </div>
      </form>
    </>
  );
}

function Bloc({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <section className="space-y-4 rounded-md bg-white p-5">
      <h2 className="text-lg font-bold">{titre}</h2>
      {children}
    </section>
  );
}

function Champ({ label, id, aide, erreur, children }: { label: string; id: string; aide?: string; erreur?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="libelle">
        {label}
      </label>
      {children}
      {erreur ? (
        <p className="mt-1 text-sm text-brique">{erreur}</p>
      ) : (
        aide && <p className="mt-1 text-sm text-gris">{aide}</p>
      )}
    </div>
  );
}

function Photos({ product, onChange, onError }: { product: Product; onChange: (p: Product) => void; onError: (e: unknown) => void }) {
  const [view, setView] = useState<View>(product.photos.some(p => p.view === "recto") ? "verso" : "recto");
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      let current = product;
      for (const f of Array.from(files)) {
        current = (await adminApi.addPhoto(product.id, f, view)).product;
      }
      onChange(current);
      forgetCatalogue();
      if (view === "recto") setView("verso");
    } catch (e) {
      onError(e);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  const remove = async (photoId: number) => {
    try {
      onChange((await adminApi.removePhoto(product.id, photoId)).product);
      forgetCatalogue();
    } catch (e) {
      onError(e);
    }
  };

  return (
    <Bloc titre="Photos">
      <p className="text-sm text-gris">
        JPEG, PNG ou WebP, 8 Mo maximum. La photo « Devant » sert de vignette dans le catalogue, « Dos » s’affiche au survol.
      </p>
      {product.photos.length > 0 && (
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {product.photos.map(ph => (
            <li key={ph.id} className="overflow-hidden rounded border border-trait">
              <img src={ph.url} alt={ph.alt} className="photo-maillot aspect-[4/5] w-full object-cover" />
              <div className="flex items-center justify-between px-2 py-1 text-sm">
                <span className="font-semibold">{VIEWS[ph.view]}</span>
                <button type="button" className="text-brique underline" onClick={() => remove(ph.id)}>
                  Retirer
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="vue" className="libelle">
            Vue
          </label>
          <select id="vue" className="champ w-auto" value={view} onChange={e => setView(e.target.value as View)}>
            {Object.entries(VIEWS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
        <label className={`btn btn-contour ${busy ? "pointer-events-none opacity-50" : ""}`}>
          {busy ? "Envoi…" : "Choisir des photos"}
          <input
            ref={input}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="sr-only"
            onChange={e => upload(e.target.files)}
            disabled={busy}
          />
        </label>
      </div>
    </Bloc>
  );
}

function Suppression({ product, onError }: { product: Product; onError: (e: unknown) => void }) {
  const [confirm, setConfirm] = useState(false);
  if (!confirm) {
    return (
      <button type="button" className="btn btn-texte w-full text-brique" onClick={() => setConfirm(true)}>
        Supprimer ce maillot
      </button>
    );
  }
  return (
    <div role="alert" className="rounded-md border-2 border-brique bg-white p-4">
      <p>
        Supprimer {product.team} {product.season} ({formatPrice(product.price)}) et ses {product.photos.length} photo
        {product.photos.length > 1 ? "s" : ""} ? Impossible de revenir en arrière.
      </p>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          className="btn bg-brique text-white"
          onClick={async () => {
            try {
              await adminApi.remove(product.id);
              forgetCatalogue();
              backToList();
            } catch (e) {
              onError(e);
            }
          }}
        >
          Supprimer définitivement
        </button>
        <button type="button" className="btn btn-contour" onClick={() => setConfirm(false)}>
          Garder
        </button>
      </div>
    </div>
  );
}
