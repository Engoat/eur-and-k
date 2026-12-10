import { useEffect, useState, type FormEvent } from "react";
import { parsePrice, settingsInput, type Settings } from "../../shared/catalogue.ts";
import { adminApi, ApiError } from "../lib/api.ts";
import { forgetCatalogue } from "../lib/catalogue.ts";
import { useTitle } from "../lib/router.tsx";

const toText = (c: number | null) => (c === null ? "" : (c / 100).toFixed(2).replace(".", ",").replace(/,00$/, ""));

export function Reglages({ onExpired }: { onExpired: () => void }) {
  useTitle("Réglages");
  const [s, setS] = useState<Settings | null>(null);
  const [shipping, setShipping] = useState("");
  const [freeFrom, setFreeFrom] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    adminApi.settings().then(
      r => {
        setS(r.settings);
        setShipping(toText(r.settings.shippingPrice));
        setFreeFrom(toText(r.settings.freeShippingFrom));
      },
      (e: ApiError) => (e.status === 401 ? onExpired() : setError(e.message)),
    );
  }, [onExpired]);

  if (!s) return error ? <p className="text-brique">{error}</p> : null;
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setS(x => (x ? { ...x, [k]: v } : x));

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const shippingPrice = shipping.trim() === "" ? 0 : parsePrice(shipping);
    const freeShippingFrom = freeFrom.trim() === "" ? null : parsePrice(freeFrom);
    if (shippingPrice === null || (freeFrom.trim() !== "" && freeShippingFrom === null)) {
      setError("Écris les montants de livraison en euros, par exemple 5,90.");
      return;
    }
    const parsed = settingsInput.safeParse({ ...s, shippingPrice, freeShippingFrom });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Réglages invalides.");
      return;
    }
    setSaving(true);
    try {
      await adminApi.saveSettings(parsed.data);
      forgetCatalogue();
      setNotice("Réglages enregistrés.");
    } catch (err) {
      if ((err as ApiError).status === 401) onExpired();
      else setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const field = "space-y-4 rounded-md bg-white p-5";
  return (
    <form onSubmit={save} noValidate className="max-w-2xl space-y-6">
      <h1 className="titre text-4xl">Réglages</h1>

      <section className={field}>
        <h2 className="text-lg font-bold">Bandeau du haut</h2>
        <div>
          <label htmlFor="banner" className="libelle">
            Message
          </label>
          <input id="banner" className="champ" value={s.banner} onChange={e => set("banner", e.target.value)} maxLength={140} />
          <p className="mt-1 text-sm text-gris">Laisse vide pour masquer le bandeau.</p>
        </div>
      </section>

      <section className={field}>
        <h2 className="text-lg font-bold">Livraison et retours</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="shipping" className="libelle">
              Prix de la livraison (€)
            </label>
            <input id="shipping" className="champ" inputMode="decimal" value={shipping} onChange={e => setShipping(e.target.value)} />
          </div>
          <div>
            <label htmlFor="freeFrom" className="libelle">
              Offerte à partir de (€)
            </label>
            <input id="freeFrom" className="champ" inputMode="decimal" value={freeFrom} onChange={e => setFreeFrom(e.target.value)} />
            <p className="mt-1 text-sm text-gris">Vide : jamais offerte.</p>
          </div>
        </div>
        <div>
          <label htmlFor="shippingInfo" className="libelle">
            Détails de livraison
          </label>
          <textarea id="shippingInfo" rows={3} className="champ" value={s.shippingInfo} onChange={e => set("shippingInfo", e.target.value)} placeholder="Transporteur, délais, pays desservis" />
        </div>
        <div>
          <label htmlFor="returnsInfo" className="libelle">
            Conditions de retour
          </label>
          <textarea id="returnsInfo" rows={3} className="champ" value={s.returnsInfo} onChange={e => set("returnsInfo", e.target.value)} />
        </div>
      </section>

      <section className={field}>
        <h2 className="text-lg font-bold">Contact</h2>
        <div>
          <label htmlFor="email" className="libelle">
            Adresse e-mail de la boutique
          </label>
          <input id="email" type="email" className="champ" value={s.contactEmail} onChange={e => set("contactEmail", e.target.value)} />
        </div>
        <div>
          <label htmlFor="insta" className="libelle">
            Lien Instagram
          </label>
          <input id="insta" type="url" className="champ" value={s.instagram} onChange={e => set("instagram", e.target.value)} placeholder="https://www.instagram.com/…" />
        </div>
      </section>

      <section className={field}>
        <h2 className="text-lg font-bold">Paiement</h2>
        <div>
          <label htmlFor="payment" className="libelle">
            Message affiché à la place du paiement
          </label>
          <textarea id="payment" rows={3} className="champ" value={s.paymentMessage} onChange={e => set("paymentMessage", e.target.value)} />
          <p className="mt-1 text-sm text-gris">Le paiement en ligne n’est pas encore branché : les clients voient ce message sur la page Commande.</p>
        </div>
      </section>

      {error && <p role="alert" className="text-brique">{error}</p>}
      {notice && <p role="status" className="text-pelouse">{notice}</p>}
      <button type="submit" className="btn btn-plein" disabled={saving}>
        {saving ? "Enregistrement…" : "Enregistrer les réglages"}
      </button>
    </form>
  );
}
