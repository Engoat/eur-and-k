import { useEffect, useState } from "react";
import { DEFAULT_SETTINGS, type Product, type Settings } from "../../shared/catalogue.ts";
import { api } from "./api.ts";

interface Catalogue {
  products: Product[];
  settings: Settings;
}

let cache: Catalogue | null = null;
let pending: Promise<Catalogue> | null = null;

function fetchCatalogue() {
  pending ??= api.catalogue().then(
    c => {
      cache = c;
      pending = null;
      return c;
    },
    e => {
      pending = null;
      throw e;
    },
  );
  return pending;
}

/** The published catalogue and the shop settings, fetched once per visit. */
export function useCatalogue() {
  const [data, setData] = useState<Catalogue | null>(cache);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (cache) return;
    let live = true;
    fetchCatalogue()
      .then(c => live && setData(c))
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [attempt]);
  return {
    products: data?.products ?? null,
    settings: data?.settings ?? DEFAULT_SETTINGS,
    error,
    retry: () => {
      setError(null);
      setAttempt(a => a + 1);
    },
  };
}

/** The admin calls this after a change so the shop pages show it. */
export function forgetCatalogue() {
  cache = null;
}
