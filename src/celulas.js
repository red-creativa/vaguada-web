/**
 * celulas.js — muestra viva de microscopio, dibujada en un <canvas>.
 *
 * No es un video ni un loop: cada organismo decide su propio movimiento, así
 * que nunca se repite y no tiene principio ni fin.
 *   · bacterias que nadan, frenan, giran, crecen y se dividen
 *   · ciliados que se deslizan, chocan, retroceden y cambian de rumbo
 *   · amebas que se deforman, cadenas de cocos, flóculos y partículas
 */

const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const many = (n, make) => Array.from({ length: n }, make);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function createSample(ctx, { main, accent }) {
  let W = 0;
  let H = 0;
  let S = 1; // escala general de los organismos
  let t = rnd(0, 1000);
  let bacteria = [];
  let ciliates = [];
  let amoebas = [];
  let chains = [];
  let flocs = [];
  let dots = [];
  let maxBacteria = 0;

  /* ── Nacimiento ─────────────────────────────────────────────────────────── */

  const place = () => ({ x: rnd(0, W), y: rnd(0, H), a: rnd(0, TAU), ph: rnd(0, TAU) });

  const newBacterium = (o = {}) => {
    const base = rnd(13, 19);
    return {
      ...place(), base, len: base * rnd(1, 1.9), h: rnd(3.4, 4.8), grow: rnd(0.25, 0.6),
      speed: rnd(16, 44), v: 0, turn: 0, running: Math.random() < 0.7, timer: rnd(0.2, 3),
      depth: rnd(0.45, 1), alpha: 1, dying: false, ...o,
    };
  };
  const newCiliate = () => ({
    ...place(), l: rnd(24, 34), w: rnd(10, 13), speed: rnd(26, 46), v: 0,
    mode: "swim", timer: rnd(2, 7), spin: 0, depth: rnd(0.75, 1),
  });
  const newAmoeba = () => ({ ...place(), r: rnd(20, 29), speed: rnd(3, 6), waves: many(4, () => ({ p: rnd(0, TAU), s: rnd(0.25, 0.7) * (Math.random() < 0.5 ? -1 : 1) })) });
  const newChain = () => ({ ...place(), n: Math.round(rnd(4, 8)), v: rnd(3, 8), spin: rnd(-0.14, 0.14) });
  const newFloc = () => ({
    ...place(), r: rnd(20, 32), v: rnd(1.5, 4), spin: rnd(-0.05, 0.05),
    cells: many(15, () => ({ a: rnd(0, TAU), d: Math.sqrt(Math.random()), r: rnd(1.6, 4), p: rnd(0, TAU), s: rnd(1.2, 3) })),
  });
  const newDot = () => ({ ...place(), r: rnd(0.6, 1.9), vx: 0, vy: 0, depth: rnd(0.3, 1) });

  /** Ajusta la muestra al tamaño disponible, conservando lo que ya está vivo. */
  function resize(w, h) {
    const kx = W ? w / W : 1;
    const ky = H ? h / H : 1;
    W = w;
    H = h;
    S = w < 768 ? 1.15 : 1.5;
    const area = (w * h) / (S * S);
    const fit = (list, n, make) => {
      const kept = list.slice(0, n);
      kept.forEach((o) => { o.x *= kx; o.y *= ky; });
      return kept.concat(many(n - kept.length, () => make()));
    };
    maxBacteria = Math.round(clamp(area / 13000, 10, 38));
    bacteria = fit(bacteria, maxBacteria, newBacterium);
    ciliates = fit(ciliates, Math.round(clamp(area / 85000, 2, 6)), newCiliate);
    amoebas = fit(amoebas, Math.round(clamp(area / 160000, 1, 4)), newAmoeba);
    chains = fit(chains, Math.round(clamp(area / 60000, 2, 8)), newChain);
    flocs = fit(flocs, Math.round(clamp(area / 130000, 1, 5)), newFloc);
    dots = fit(dots, Math.round(clamp(area / 7000, 20, 70)), newDot);
  }

  /* ── Movimiento ─────────────────────────────────────────────────────────── */

  /** Avanza un organismo; al salir por un borde vuelve por el opuesto, siempre fuera de la vista. */
  function move(o, vx, vy, dt) {
    // Corriente muy lenta del líquido, común a toda la muestra.
    const cx = Math.sin(o.y * 0.004 + t * 0.09) * 5 + Math.sin(t * 0.05) * 3;
    const cy = Math.cos(o.x * 0.0035 - t * 0.07) * 4;
    const m = 60 * S;
    o.x += (vx + cx) * S * dt;
    o.y += (vy + cy) * S * dt;
    if (o.x < -m) o.x = W + m; else if (o.x > W + m) o.x = -m;
    if (o.y < -m) o.y = H + m; else if (o.y > H + m) o.y = -m;
  }

  function step(dt) {
    t += dt;
    // Ruido independiente de los cuadros por segundo.
    const jit = Math.sqrt(dt);

    const born = [];
    for (const b of bacteria) {
      b.timer -= dt;
      if (b.timer <= 0) {
        b.running = !b.running;
        b.timer = b.running ? rnd(1, 4.5) : rnd(0.2, 0.7);
        b.turn = b.running ? rnd(-0.35, 0.35) : rnd(2, 5.5) * (Math.random() < 0.5 ? -1 : 1);
      }
      b.v += ((b.running ? b.speed : 2) - b.v) * Math.min(1, dt * 5);
      b.a += b.turn * dt + rnd(-0.7, 0.7) * jit;
      b.ph += dt * (6 + b.v * 0.45);
      b.len += b.grow * dt;
      b.alpha = b.dying ? b.alpha - dt / 4 : Math.min(1, b.alpha + dt / 2);
      move(b, Math.cos(b.a) * b.v + rnd(-9, 9) * jit, Math.sin(b.a) * b.v + rnd(-9, 9) * jit, dt);
      // Al duplicar su largo se divide en dos hijas.
      if (b.len >= b.base * 2.15 && !b.dying) {
        const half = b.len / 2;
        const d = (half / 2) * S;
        const [cx, cy] = [Math.cos(b.a) * d, Math.sin(b.a) * d];
        born.push(newBacterium({ x: b.x - cx, y: b.y - cy, a: b.a + Math.PI + rnd(-0.3, 0.3), h: b.h, depth: b.depth, base: half * 0.98, len: half, running: true }));
        Object.assign(b, { x: b.x + cx, y: b.y + cy, base: half * 0.98, len: half, grow: rnd(0.25, 0.6), running: true, timer: rnd(1, 3), turn: rnd(-0.5, 0.5) });
      }
    }
    // Por cada nacimiento de más, otra se desvanece: la población queda estable.
    bacteria = bacteria.filter((b) => b.alpha > 0).concat(born);
    let extra = bacteria.filter((b) => !b.dying).length - maxBacteria;
    for (const b of bacteria) {
      if (extra <= 0) break;
      if (!b.dying && !born.includes(b)) { b.dying = true; extra--; }
    }

    for (const c of ciliates) {
      c.timer -= dt;
      if (c.timer <= 0) {
        // Reacción de evasión típica: retrocede, gira y sigue.
        if (c.mode === "swim") { c.mode = "back"; c.timer = rnd(0.4, 0.9); c.spin = 0; }
        else if (c.mode === "back") { c.mode = "turn"; c.timer = rnd(0.4, 1); c.spin = rnd(1.2, 2.6) * (Math.random() < 0.5 ? -1 : 1); }
        else { c.mode = "swim"; c.timer = rnd(3, 10); c.spin = rnd(-0.18, 0.18); }
      }
      const target = c.mode === "swim" ? c.speed : c.mode === "back" ? -c.speed * 0.6 : 5;
      c.v += (target - c.v) * Math.min(1, dt * 3);
      c.ph += dt * 1.7;
      c.a += (c.spin + (c.mode === "swim" ? Math.sin(c.ph) * 0.3 : 0)) * dt;
      move(c, Math.cos(c.a) * c.v, Math.sin(c.a) * c.v, dt);
    }

    for (const m of amoebas) {
      m.a += Math.sin(t * 0.13 + m.ph) * 0.12 * dt;
      for (const w of m.waves) w.p += w.s * dt;
      const push = m.speed * (1 + Math.sin(t * 0.8 + m.ph) * 0.7); // avanza a pulsos
      move(m, Math.cos(m.a) * push, Math.sin(m.a) * push, dt);
    }
    for (const c of [...chains, ...flocs]) {
      c.a += c.spin * dt + rnd(-0.12, 0.12) * jit;
      move(c, Math.cos(c.ph) * c.v, Math.sin(c.ph) * c.v, dt);
    }
    for (const d of dots) {
      // Movimiento browniano.
      d.vx += rnd(-70, 70) * jit - d.vx * 3 * dt;
      d.vy += rnd(-70, 70) * jit - d.vy * 3 * dt;
      move(d, d.vx, d.vy, dt);
    }
  }

  /* ── Dibujo ─────────────────────────────────────────────────────────────── */

  const paint = (alpha, fill, stroke, width = 0.9) => {
    if (fill) { ctx.globalAlpha = alpha * fill; ctx.fill(); }
    if (stroke) { ctx.globalAlpha = alpha * stroke; ctx.lineWidth = width; ctx.stroke(); }
  };
  const disc = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), 0, TAU); };
  const local = (o, fn) => {
    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.rotate(o.a);
    ctx.scale(S, S);
    fn();
    ctx.restore();
  };

  function drawBacterium(b) {
    const al = b.alpha * b.depth;
    const hl = b.len / 2 - b.h / 2;
    const r = b.h / 2;
    const bend = Math.sin(b.ph * 0.5) * 1.3;
    // Flagelo que ondula más rápido cuando nada.
    ctx.beginPath();
    ctx.moveTo(-hl - r, 0);
    for (let k = 1; k <= 9; k++) ctx.lineTo(-hl - r - k * 1.9, Math.sin(b.ph - k * 0.85) * Math.min(2.4, k * 0.5));
    paint(al, 0, 0.5, 0.7);
    ctx.beginPath();
    ctx.moveTo(-hl, -r);
    ctx.quadraticCurveTo(0, -r + bend, hl, -r);
    ctx.arc(hl, 0, r, -Math.PI / 2, Math.PI / 2);
    ctx.quadraticCurveTo(0, r + bend, -hl, r);
    ctx.arc(-hl, 0, r, Math.PI / 2, -Math.PI / 2);
    paint(al, 0.32, 0.9);
    // Tabique: aparece a medida que se acerca la división.
    const split = clamp((b.len / b.base - 1.6) / 0.5, 0, 1);
    if (split > 0) {
      ctx.beginPath();
      ctx.moveTo(0, -r + bend / 2);
      ctx.lineTo(0, r + bend / 2);
      paint(al * split, 0, 0.95, 1.1);
    }
  }

  function drawCiliate(c) {
    const al = c.depth;
    const { l, w } = c;
    const roll = Math.sin(c.ph) * 0.12; // rota sobre su eje al avanzar
    const rim = (u) => [Math.cos(u) * l, Math.sin(u) * w * (1 + roll - Math.cos(u) * 0.16)];
    // Cilios batiendo en onda.
    ctx.beginPath();
    for (let k = 0; k < 44; k++) {
      const u = (k / 44) * TAU;
      const [x, y] = rim(u);
      const beat = Math.sin(t * 13 - k * 0.75) * 1.7;
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(u) * 2.6 - 1.4 + beat, y + Math.sin(u) * 4);
    }
    paint(al, 0, 0.55, 0.6);
    ctx.beginPath();
    for (let k = 0; k <= 36; k++) ctx.lineTo(...rim((k / 36) * TAU));
    ctx.closePath();
    paint(al, 0.2, 0.9, 1);
    // Surco oral, núcleo y vacuolas.
    ctx.beginPath();
    ctx.moveTo(l * 0.55, -w * 0.55);
    ctx.quadraticCurveTo(l * 0.2, w * 0.1, -l * 0.08, -w * 0.15);
    paint(al, 0, 0.5, 0.9);
    ctx.beginPath();
    ctx.ellipse(-l * 0.12, w * 0.25, l * 0.2, w * 0.27, 0.3, 0, TAU);
    paint(al, 0.5, 0);
    for (let k = 0; k < 5; k++) {
      const u = t * 0.35 + c.ph * 0.05 + (k / 5) * TAU;
      disc(Math.cos(u) * l * 0.6, Math.sin(u) * w * 0.5, 1.5 + (k % 3) * 0.5);
      paint(al, 0.4, 0);
    }
    // Vacuola contráctil: se llena de a poco y se vacía de golpe.
    const fill = (t * 0.32 + c.l) % 1;
    disc(-l * 0.66, 0, (fill < 0.88 ? fill / 0.88 : (1 - fill) / 0.12) * 3.3);
    paint(al, 0, 0.8, 0.8);
  }

  function drawAmoeba(m) {
    const N = 30;
    const pts = many(N, (_, i) => {
      const u = (i / N) * TAU;
      let r = 1;
      m.waves.forEach((w, k) => { r += Math.sin(u * (k + 2) + w.p) * (0.17 - k * 0.025); });
      r += Math.max(0, Math.cos(u)) ** 3 * (0.3 + Math.sin(t * 0.8 + m.ph) * 0.22); // seudópodo de avance
      return [Math.cos(u) * r * m.r, Math.sin(u) * r * m.r];
    });
    const mid = (i) => [(pts[i % N][0] + pts[(i + 1) % N][0]) / 2, (pts[i % N][1] + pts[(i + 1) % N][1]) / 2];
    ctx.beginPath();
    ctx.moveTo(...mid(0));
    for (let i = 1; i <= N; i++) ctx.quadraticCurveTo(...pts[i % N], ...mid(i));
    ctx.closePath();
    paint(1, 0.16, 0.75, 1);
    disc(Math.sin(t * 0.3 + m.ph) * 4 - 3, Math.cos(t * 0.24 + m.ph) * 3, m.r * 0.24);
    paint(1, 0.45, 0.4);
    for (let k = 0; k < 8; k++) {
      const u = k * 2.4 + Math.sin(t * 0.4 + k) * 0.6;
      const d = m.r * (0.4 + 0.17 * Math.sin(t * 0.55 + k * 1.9));
      disc(Math.cos(u) * d, Math.sin(u) * d, 0.9 + (k % 3) * 0.6);
      paint(1, 0.45, 0);
    }
  }

  function drawChain(c) {
    let x = 0;
    let y = 0;
    for (let k = 0; k < c.n; k++) {
      disc(x, y, 3 + Math.sin(t * 2 + k + c.ph) * 0.2);
      paint(0.85, 0.35, 0.85, 0.8);
      const u = Math.sin(t * 1.1 + c.ph + k * 0.8) * 0.45;
      x += Math.cos(u) * 6.3;
      y += Math.sin(u) * 6.3;
    }
  }

  function drawFloc(f) {
    ctx.beginPath();
    for (let k = 0; k <= 40; k++) {
      const u = (k / 40) * TAU;
      const r = f.r * (1 + Math.sin(u * 3 + t * 0.4 + f.ph) * 0.09 + Math.sin(u * 5 - t * 0.3) * 0.05);
      ctx.lineTo(Math.cos(u) * r * 1.15, Math.sin(u) * r * 0.82);
    }
    ctx.closePath();
    paint(1, 0.09, 0.32, 0.8);
    for (const c of f.cells) {
      const d = c.d * f.r * 0.82;
      disc(Math.cos(c.a) * d * 1.1 + Math.sin(t * c.s + c.p) * 1.1, Math.sin(c.a) * d * 0.78 + Math.cos(t * c.s * 1.2 + c.p) * 1.1, c.r);
      paint(1, 0.38, 0);
    }
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = "round";
    const color = (c) => { ctx.fillStyle = c; ctx.strokeStyle = c; };
    color(accent);
    for (const f of flocs) local(f, () => drawFloc(f));
    for (const m of amoebas) local(m, () => drawAmoeba(m));
    color(main);
    for (const d of dots) { disc(d.x, d.y, d.r * S); paint(d.depth, 0.6, 0); }
    for (const c of chains) local(c, () => drawChain(c));
    for (const b of bacteria) local(b, () => drawBacterium(b));
    for (const c of ciliates) local(c, () => drawCiliate(c));
    ctx.globalAlpha = 1;
  }

  return { resize, step, draw };
}
