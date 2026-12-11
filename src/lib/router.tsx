import { useEffect, useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent } from "react";
import { flushSync } from "react-dom";

const listeners = new Set<() => void>();
const notify = () => listeners.forEach(l => l());
if (typeof window !== "undefined") window.addEventListener("popstate", notify);

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function navigate(to: string, { replace = false } = {}) {
  if (to === location.pathname + location.search) return;
  const go = () => {
    history[replace ? "replaceState" : "pushState"](null, "", to);
    window.scrollTo(0, 0);
    flushSync(notify);
  };
  // between pages (not when a filter changes), the browser cross-fades, and a jersey photo
  // grows from its card into the product page: they share a view-transition name
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  const calme = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!replace && doc.startViewTransition && !calme) doc.startViewTransition(go);
  else go();
}

export function useLocation() {
  const path = useSyncExternalStore(subscribe, () => location.pathname);
  const search = useSyncExternalStore(subscribe, () => location.search);
  return { path, search };
}

/** Matches "/maillot/:slug" style patterns. Returns the params, or null. */
export function match(pattern: string, path: string): Record<string, string> | null {
  const a = pattern.split("/").filter(Boolean);
  const b = path.split("/").filter(Boolean);
  if (a.length !== b.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < a.length; i++) {
    if (a[i].startsWith(":")) params[a[i].slice(1)] = decodeURIComponent(b[i]);
    else if (a[i] !== b[i]) return null;
  }
  return params;
}

export function Link({ href, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const go = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigate(href);
  };
  return <a href={href} onClick={go} {...rest} />;
}

export function useTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} | Eur and K` : "Eur and K, maillots de foot rétro et actuels";
  }, [title]);
}
