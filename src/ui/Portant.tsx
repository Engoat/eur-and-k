import { useEffect, useRef } from "react";
import { formatPrice, type Product } from "../../shared/catalogue.ts";
import { calme } from "../lib/mouvement.ts";
import { Link } from "../lib/router.tsx";

/*
 * The rack: the jerseys hang on a chrome rail, each photo clipped to a hanger. They slide in
 * along the rail when the page opens, then keep a slow sway. A hand passing in front pushes
 * them: each one is a damped pendulum, kicked by the pointer's speed where it crosses.
 */
export function Portant({ products }: { products: Product[] }) {
  const cintres = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    if (calme()) return;
    const n = products.length;
    const angle = new Float32Array(n);
    const vitesse = new Float32Array(n);
    // they arrive with a swing, each a little out of step
    for (let i = 0; i < n; i++) vitesse[i] = (i % 2 ? -1 : 1) * (0.9 + (i % 3) * 0.25);
    let px = -1, py = -1, pvx = 0, raf = 0, last = performance.now();

    const onMove = (e: PointerEvent) => {
      if (px >= 0) pvx = e.clientX - px;
      px = e.clientX;
      py = e.clientY;
    };
    window.addEventListener("pointermove", onMove, { passive: true });

    const tick = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      for (let i = 0; i < n; i++) {
        const el = cintres.current[i];
        if (!el) continue;
        const r = el.getBoundingClientRect();
        // the pointer pushes the jerseys it crosses, harder the faster it moves
        if (py > r.top && py < r.bottom) {
          const d = Math.abs(px - (r.left + r.width / 2)) / (r.width * 0.75);
          if (d < 1) vitesse[i] += pvx * 0.045 * (1 - d);
        }
        // pendulum: pulled back to vertical, slowly damped, never quite still
        const t = now / 1000;
        const souffle = Math.sin(t * 0.9 + i * 1.7) * 0.6;
        vitesse[i] += (-angle[i] * 9 + souffle - vitesse[i] * 1.1) * dt;
        angle[i] = Math.max(-28, Math.min(28, angle[i] + vitesse[i] * dt * 9));
        el.style.transform = `rotate(${angle[i].toFixed(2)}deg)`;
      }
      pvx *= 0.8;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
    };
  }, [products.length]);

  return (
    <div className="portant" aria-label="Quelques maillots du moment">
      <div className="tringle" aria-hidden="true" />
      <ul className="portant__liste">
        {products.map((p, i) => {
          const photo = p.photos.find(x => x.view === "recto") ?? p.photos[0];
          return (
            <li key={p.id} className="portant__place" style={{ "--i": i } as React.CSSProperties}>
              <div className="cintre" ref={el => { cintres.current[i] = el; }}>
                <svg viewBox="0 0 120 60" className="cintre__crochet" aria-hidden="true">
                  <path d="M60 30 V18 a8 8 0 1 0 -8 -8" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
                  <path d="M60 30 L10 52 Q6 56 12 56 H108 Q114 56 110 52 Z" fill="none" stroke="currentColor" strokeWidth="5" strokeLinejoin="round" />
                </svg>
                <Link href={`/maillot/${p.slug}`} className="cintre__carte" aria-label={`${p.team} ${p.season}, ${formatPrice(p.price)}`}>
                  {photo && <img src={photo.url} alt="" loading={i < 5 ? "eager" : "lazy"} />}
                  <span className="cintre__etiquette">
                    <b>{p.team}</b>
                    <span>
                      {p.season} · {formatPrice(p.price)}
                    </span>
                  </span>
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
