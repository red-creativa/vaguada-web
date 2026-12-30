/**
 * decoracion.jsx — fondo de microscopio compartido por la landing y el asistente.
 * Puramente decorativo; los organismos y su movimiento están en celulas.js.
 */

import { useEffect, useRef } from "react";
import { createSample } from "./celulas";

const MAX_PIXELS = 2_600_000; // tope de resolución, para que no pese en celulares

/** Muestra viva vista al microscopio. Se pausa sola cuando no está en pantalla. */
export function Microscope({ className = "" }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;
    const sample = createSample(ctx, { main: getComputedStyle(canvas).color, accent: "#4f7a4c" });
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let last = 0;
    let visible = false;
    let ready = false;

    // En celular las secciones están apiladas: la que no se ve no se dibuja.
    const slide = canvas.closest(".mobile-slide");

    const loop = (now) => {
      if (slide?.getAttribute("aria-hidden") === "true") {
        last = 0;
        frame = requestAnimationFrame(loop);
        return;
      }
      // Tras una pausa retoma donde quedó, sin saltos.
      sample.step(last ? Math.min(0.05, (now - last) / 1000) : 0.016);
      last = now;
      sample.draw();
      frame = requestAnimationFrame(loop);
    };
    const update = () => {
      cancelAnimationFrame(frame);
      last = 0;
      if (ready && visible && !still.matches) frame = requestAnimationFrame(loop);
    };

    const sizes = new ResizeObserver(() => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!w || !h) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MAX_PIXELS / (w * h)));
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      sample.resize(w, h);
      sample.draw();
      if (!ready) {
        ready = true;
        update();
      }
    });
    const views = new IntersectionObserver((entries) => {
      visible = entries.at(-1).isIntersecting;
      update();
    });

    sizes.observe(canvas);
    views.observe(canvas);
    still.addEventListener("change", update);
    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      views.disconnect();
      still.removeEventListener("change", update);
    };
  }, []);

  return (
    <div aria-hidden="true" className={`microscope absolute inset-0 overflow-hidden pointer-events-none text-[var(--e-teal)] ${className}`}>
      <canvas ref={ref} className="block w-full h-full" />
    </div>
  );
}
