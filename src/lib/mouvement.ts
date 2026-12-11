import { useEffect, useRef, useState } from "react";

/** The visitor asked their system for less motion: everything moves at once or not at all. */
export const calme = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Marks an element `data-vu` the first time it scrolls into view, so CSS can reveal it.
 * Children with `--i` set reveal one after another (see `.apparait` in index.css).
 */
export function useApparition<T extends HTMLElement>(seuil = 0.15) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (calme() || !("IntersectionObserver" in window)) {
      el.dataset.vu = "";
      return;
    }
    const io = new IntersectionObserver(
      entries => {
        for (const e of entries) {
          if (e.isIntersecting) {
            (e.target as HTMLElement).dataset.vu = "";
            io.unobserve(e.target);
          }
        }
      },
      { threshold: seuil, rootMargin: "0px 0px -6% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [seuil]);
  return ref;
}

/**
 * Scroll speed in pixels per frame, smoothed, written to the CSS variable `--vitesse` on the
 * root element: the ticker leans and hurries with it.
 */
export function useVitesseDefilement() {
  useEffect(() => {
    if (calme()) return;
    let last = window.scrollY;
    let v = 0;
    let raf = 0;
    const tick = () => {
      const y = window.scrollY;
      v += (y - last - v) * 0.12;
      last = y;
      document.documentElement.style.setProperty("--vitesse", v.toFixed(2));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
}

/** Progress (0 → 1) of the page scroll through an element taller than the screen. */
export function useProgression<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [k, setK] = useState(0);
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      setK(span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);
  return { ref, k };
}

/**
 * Sends a small copy of an image flying from where it is to an element (the cart button),
 * then calls `fini`. Without the Web Animations API, or with less motion asked, it only calls back.
 */
export function envol(depuis: HTMLElement | null, vers: Element | null, fini: () => void) {
  if (!depuis || !vers || calme() || !depuis.animate) {
    fini();
    return;
  }
  const a = depuis.getBoundingClientRect();
  const b = vers.getBoundingClientRect();
  const copie = depuis.cloneNode(true) as HTMLElement;
  Object.assign(copie.style, {
    position: "fixed",
    left: `${a.left}px`,
    top: `${a.top}px`,
    width: `${a.width}px`,
    height: `${a.height}px`,
    margin: "0",
    zIndex: "60",
    pointerEvents: "none",
    borderRadius: "12px",
    boxShadow: "0 20px 50px rgb(7 31 71 / 0.35)",
  });
  document.body.appendChild(copie);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const anim = copie.animate(
    [
      { transform: "translate(0, 0) scale(1) rotate(0deg)", opacity: 1 },
      { transform: `translate(${dx * 0.55}px, ${dy * 0.25 - 80}px) scale(0.45) rotate(-8deg)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.06) rotate(-14deg)`, opacity: 0.6 },
    ],
    { duration: 720, easing: "cubic-bezier(0.45, 0, 0.2, 1)" },
  );
  anim.onfinish = () => {
    copie.remove();
    fini();
  };
}
