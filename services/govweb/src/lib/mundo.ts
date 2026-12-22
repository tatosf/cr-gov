import { altura, deAtrasAdelante, type Ciudad, type Edificio } from "./ciudad.ts";
import { CONTENEDOR, datoEn, valorEn, type Flujo, type Pila } from "./dolares.ts";
import { colones, dolares, fecha, numero } from "./formato.ts";

/** Draws the city on a canvas and handles moving around it. It holds no figures of its own: every height comes from the data it receives. */

export type Vista = "gasto" | "dolares";
export interface Datos {
  ciudad: Ciudad;
  flujos: Flujo[];
  pilas: Pila[];
}
export interface Mundo {
  poner(vista: Vista, anio: number): void;
  elegir(id: string | null, volar?: boolean): void;
  encuadrar(vista: Vista): void;
  acercar(factor: number): void;
  margen(derecha: number, abajo: number): void;
  destruir(): void;
}

// A tile is 32 × 16 pixels and a cube with the side of a tile is 18 pixels high.
const [TX, TY, TZ] = [16, 8, 18];
const px = (x: number, y: number) => (x - y) * TX;
const py = (x: number, y: number, z = 0) => (x + y) * TY - z;
const RETIRO = 0.07;
const MUELLE = 5;
const CONT_ALTO = 9;

interface Color {
  muro: string;
  sombra: string;
  techo: string;
  suelo: string;
}
const COLORES: Record<string, Color> = {
  municipal: { muro: "#f6e7c8", sombra: "#d9c39a", techo: "#cc5a3c", suelo: "#d8cfbb" },
  deporte: { muro: "#e4efe6", sombra: "#b8cfbd", techo: "#2f8f5b", suelo: "#5fb04a" },
  servicios: { muro: "#dbe4ee", sombra: "#aab9cb", techo: "#f0b429", suelo: "#c9ced6" },
  finanzas: { muro: "#b9d7ee", sombra: "#7ba6cb", techo: "#2f5f94", suelo: "#cfd3da" },
  comunidad: { muro: "#fadfb9", sombra: "#dcb583", techo: "#a9603a", suelo: "#8cc06a" },
  salud: { muro: "#fbfbf8", sombra: "#ced3da", techo: "#dc4850", suelo: "#d3dcd9" },
  justicia: { muro: "#f1ecdd", sombra: "#c9bf9f", techo: "#8b7f61", suelo: "#d9d3c4" },
  educacion: { muro: "#f3cd8d", sombra: "#cf9f58", techo: "#8d4a26", suelo: "#a9c97e" },
  agro: { muro: "#dfe9bd", sombra: "#b1c07f", techo: "#6b8b35", suelo: "#b98d57" },
  cultura: { muro: "#efcfe3", sombra: "#c998b7", techo: "#8f4579", suelo: "#d6c8d3" },
  transporte: { muro: "#e4dfd5", sombra: "#b7af9f", techo: "#e08a1e", suelo: "#a7a8ab" },
  otras: { muro: "#e2e3ea", sombra: "#b3b6c4", techo: "#6d7189", suelo: "#cdced6" },
};
const ENTRA = ["#3d63c9", "#2a4cab", "#6f8fe0"];
const SALE = ["#e07b39", "#bd5d20", "#f0a368"];

interface Cosa {
  x: number;
  y: number;
  a: number;
  b: number;
  id?: string;
  /** Height in pixels, to know what is under the pointer. */
  alto(): number;
  dibujar(c: CanvasRenderingContext2D, detalle: boolean): void;
}

/** Same number for the same tile, so the trees do not move between visits. */
function azar(x: number, y: number, n = 0): number {
  const s = Math.sin(x * 127.1 + y * 311.7 + n * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

function rombo(c: CanvasRenderingContext2D | Path2D, x: number, y: number, a: number, b: number, z = 0) {
  c.moveTo(px(x, y), py(x, y, z));
  c.lineTo(px(x + a, y), py(x + a, y, z));
  c.lineTo(px(x + a, y + b), py(x + a, y + b, z));
  c.lineTo(px(x, y + b), py(x, y + b, z));
  c.closePath();
}

/** Box on the ground, with its two visible walls and its top. */
function caja(c: CanvasRenderingContext2D, x: number, y: number, a: number, b: number, z0: number, z1: number, muro: string, sombra: string, techo: string) {
  c.fillStyle = muro;
  c.beginPath();
  c.moveTo(px(x, y + b), py(x, y + b, z0));
  c.lineTo(px(x + a, y + b), py(x + a, y + b, z0));
  c.lineTo(px(x + a, y + b), py(x + a, y + b, z1));
  c.lineTo(px(x, y + b), py(x, y + b, z1));
  c.fill();
  c.fillStyle = sombra;
  c.beginPath();
  c.moveTo(px(x + a, y + b), py(x + a, y + b, z0));
  c.lineTo(px(x + a, y), py(x + a, y, z0));
  c.lineTo(px(x + a, y), py(x + a, y, z1));
  c.lineTo(px(x + a, y + b), py(x + a, y + b, z1));
  c.fill();
  c.fillStyle = techo;
  c.beginPath();
  rombo(c, x, y, a, b, z1);
  c.fill();
}

function arbol(c: CanvasRenderingContext2D, x: number, y: number, tipo: number) {
  const [X, Y] = [px(x + 0.5, y + 0.5), py(x + 0.5, y + 0.5)];
  c.fillStyle = "rgba(20,50,20,.22)";
  c.beginPath();
  c.ellipse(X + 3, Y + 1, 8, 4, 0, 0, 7);
  c.fill();
  c.fillStyle = "#7a5230";
  if (tipo < 0.25) {
    // Palm tree
    c.fillRect(X - 1, Y - 20, 2, 20);
    c.strokeStyle = "#2f8a3e";
    c.lineWidth = 2.4;
    c.beginPath();
    for (const [dx, dy] of [[-9, 3], [-7, -4], [0, -7], [7, -4], [9, 3]]) {
      c.moveTo(X, Y - 20);
      c.quadraticCurveTo(X + dx * 0.6, Y - 24 + dy * 0.4, X + dx, Y - 19 + dy);
    }
    c.stroke();
    return;
  }
  c.fillRect(X - 1, Y - 6, 2, 6);
  const [oscuro, claro] = tipo < 0.6 ? ["#2c7a38", "#4aa64c"] : ["#1f6b45", "#3b9360"];
  const s = 0.8 + tipo * 0.5;
  c.fillStyle = oscuro;
  c.beginPath();
  c.ellipse(X, Y - 12 * s, 7.5 * s, 8 * s, 0, 0, 7);
  c.fill();
  c.fillStyle = claro;
  c.beginPath();
  c.ellipse(X - 2 * s, Y - 14 * s, 4.6 * s, 4.8 * s, 0, 0, 7);
  c.fill();
}

/** Rows of windows on both walls, two per cube. They stop where the building stops. */
function ventanas(c: CanvasRenderingContext2D, x: number, y: number, l: number, h: number, vidrio: string) {
  const [cada, alto] = [TZ / 2, 4.5];
  const n = Math.max(2, Math.round(l * 2.6));
  c.fillStyle = vidrio;
  c.beginPath();
  for (let z = 3; z + alto + 1.5 <= h; z += cada)
    for (let i = 0; i < n; i++) {
      const [u, v] = [((i + 0.24) / n) * l, ((i + 0.76) / n) * l];
      for (const [x0, y0, x1, y1] of [[x + u, y + l, x + v, y + l], [x + l, y + u, x + l, y + v]]) {
        c.moveTo(px(x0, y0), py(x0, y0, z));
        c.lineTo(px(x1, y1), py(x1, y1, z));
        c.lineTo(px(x1, y1), py(x1, y1, z + alto));
        c.lineTo(px(x0, y0), py(x0, y0, z + alto));
        c.closePath();
      }
    }
  c.fill();
}

export function crearMundo(
  lienzo: HTMLCanvasElement,
  { ciudad, flujos, pilas }: Datos,
  opciones: { quieto?: boolean; alElegir?: (id: string | null) => void },
): Mundo {
  const c = lienzo.getContext("2d")!;
  const letra = getComputedStyle(lienzo).fontFamily;
  const sinMovimiento = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let [anio, vista]: [number, Vista] = [0, "gasto"];
  let elegido: string | null = null;
  let senalado: string | null = null;
  let [ancho, alto, dpr] = [1, 1, 1];
  let [margenDer, margenAbajo] = [0, 0];
  const camara = { x: 0, y: 0, z: 1 };
  let destino: typeof camara | null = null;
  let [sucio, primera] = [true, true];

  // ---- Heights, which move little by little towards the year on screen
  const valores = new Map<string, { actual: number; meta: number }>();
  const nivel = (id: string) => valores.get(id)?.actual ?? 0;
  /** With no figure for the year, the ship or the stack is not there: an empty one would read as zero. */
  const hayDato = (id: string) => (valores.get(id)?.meta ?? 0) > 0;
  const idFlujo = (f: Flujo) => `puerto:${f.clave}`;
  const idPila = (p: Pila) => `plaza:${p.clave}`;

  // ---- Everything that stands on the ground
  const cosas: Cosa[] = [];
  const edificios = new Map<string, Edificio>();
  for (const e of ciudad.edificios) {
    edificios.set(e.slug, e);
    const color = COLORES[e.barrio];
    const r = RETIRO * e.lado;
    const [x, y, l] = [e.x + r, e.y + r, e.lado - r * 2];
    cosas.push({
      x: e.x,
      y: e.y,
      a: e.lado,
      b: e.lado,
      id: e.slug,
      alto: () => nivel(e.slug) * TZ,
      dibujar(c, detalle) {
        const h = nivel(e.slug) * TZ;
        if (h < 0.02) return;
        caja(c, x, y, l, l, 0, h, color.muro, color.sombra, color.techo);
        if (!detalle) return;
        if (h > 8) ventanas(c, x, y, l, h, e.barrio === "finanzas" ? "#e8f5ff" : "#4d6a86");
        // The edge of the flat roof
        c.strokeStyle = "rgba(255,255,255,.5)";
        c.lineWidth = 0.8;
        c.beginPath();
        rombo(c, x + l * 0.09, y + l * 0.09, l * 0.82, l * 0.82, h);
        c.stroke();
        if (e.barrio === "salud" && h > 4) {
          c.fillStyle = "#fff";
          c.beginPath();
          rombo(c, x + l * 0.4, y + l * 0.22, l * 0.2, l * 0.56, h);
          rombo(c, x + l * 0.22, y + l * 0.4, l * 0.56, l * 0.2, h);
          c.fill();
        }
      },
    });
  }

  const inicioPuerto = Math.max(4, Math.min(ciudad.plaza.x, ciudad.ancho - flujos.length * MUELLE - 3));
  const agua = ciudad.alto;
  flujos.forEach((f, i) => {
    const x = inicioPuerto + i * MUELLE;
    const tonos = f.sentido === "entra" ? ENTRA : SALE;
    const id = idFlujo(f);
    const [FILAS, COLS] = [6, 3];
    cosas.push({
      x: x + 1,
      y: agua + 1.2,
      a: 3.4,
      b: 8,
      id,
      alto: () => 12 + Math.ceil(nivel(id) / (FILAS * COLS)) * CONT_ALTO,
      dibujar(c, detalle) {
        if (!hayDato(id)) return;
        // Hull, bow to the sea, and bridge
        const y = agua + 1.2;
        c.fillStyle = "rgba(255,255,255,.35)";
        c.beginPath();
        rombo(c, x + 0.8, y - 0.1, 3.8, 8.5);
        c.fill();
        caja(c, x + 1, y, 3.4, 8, 0, 9, "#7c2f2b", "#5c211f", "#c9b79a");
        caja(c, x + 1.3, y + 0.15, 2.8, 0.7, 9, 24, "#fafafa", "#cfd5dd", "#e9edf2");
        const n = Math.round(nivel(id));
        for (let k = 0; k < n; k++) {
          const piso = Math.floor(k / (FILAS * COLS));
          const [fila, col] = [Math.floor((k % (FILAS * COLS)) / COLS), k % COLS];
          const [cx, cy, z] = [x + 1.2 + col * 1.02, y + 1.1 + fila * 1.12, 9 + piso * CONT_ALTO];
          caja(c, cx, cy, 0.95, 1.05, z, z + CONT_ALTO - 0.6, tonos[0], tonos[1], tonos[2]);
          if (!detalle) continue;
          c.strokeStyle = "rgba(255,255,255,.28)";
          c.lineWidth = 0.6;
          c.beginPath();
          for (const u of [0.25, 0.5, 0.75]) {
            c.moveTo(px(cx + 0.95, cy + 1.05 * u), py(cx + 0.95, cy + 1.05 * u, z + 1.5));
            c.lineTo(px(cx + 0.95, cy + 1.05 * u), py(cx + 0.95, cy + 1.05 * u, z + CONT_ALTO - 2));
          }
          c.stroke();
        }
      },
    });
  });

  pilas.forEach((p, i) => {
    const [x, y] = [ciudad.plaza.x + 0.7 + i * 4.1, ciudad.plaza.y + 3];
    const id = idPila(p);
    const alto1 = p.forma === "moneda" ? 7 : 11;
    cosas.push({
      x,
      y,
      a: 3,
      b: 3,
      id,
      alto: () => 6 + nivel(id) * alto1,
      dibujar(c) {
        if (!hayDato(id)) return;
        caja(c, x, y, 3, 3, 0, 5, "#f3f5fa", "#c7ccda", "#ffffff");
        const n = nivel(id);
        for (let k = 0; k < n; k++) {
          const z = 5 + k * alto1;
          const h = alto1 * Math.min(1, n - k);
          if (p.forma === "caja") {
            caja(c, x + 0.6, y + 0.6, 1.8, 1.8, z, z + h, "#d9a766", "#b07d3f", "#ecc78f");
            c.strokeStyle = "rgba(90,55,20,.55)";
            c.lineWidth = 0.7;
            c.beginPath();
            c.moveTo(px(x + 0.6, y + 2.4), py(x + 0.6, y + 2.4, z));
            c.lineTo(px(x + 2.4, y + 2.4), py(x + 2.4, y + 2.4, z));
            c.lineTo(px(x + 2.4, y + 0.6), py(x + 2.4, y + 0.6, z));
            c.stroke();
            continue;
          }
          const [X, Y] = [px(x + 1.5, y + 1.5), py(x + 1.5, y + 1.5, z)];
          const [borde, cara] = p.unidad === "$" ? ["#3c8a52", "#7fcf92"] : ["#c08a12", "#f7cf4f"];
          c.fillStyle = borde;
          c.beginPath();
          c.ellipse(X, Y, 24, 12, 0, 0, Math.PI);
          c.lineTo(X - 24, Y - h);
          c.ellipse(X, Y - h, 24, 12, 0, Math.PI, 0, true);
          c.closePath();
          c.fill();
          c.strokeStyle = "rgba(255,255,255,.4)";
          c.lineWidth = 0.9;
          c.beginPath();
          c.ellipse(X, Y, 24, 12, 0, 0, Math.PI);
          c.stroke();
          c.fillStyle = cara;
          c.beginPath();
          c.ellipse(X, Y - h, 24, 12, 0, 0, 7);
          c.fill();
          c.strokeStyle = borde;
          c.lineWidth = 0.8;
          c.beginPath();
          c.ellipse(X, Y - h, 18, 9, 0, 0, 7);
          c.stroke();
        }
      },
    });
  });

  // ---- Ground: one path per colour, made once
  const suelo = new Map<string, Path2D>();
  const pintar = (color: string, x: number, y: number, a = 1, b = 1) => {
    if (!suelo.has(color)) suelo.set(color, new Path2D());
    rombo(suelo.get(color)!, x, y, a, b);
  };
  const calles = new Set(ciudad.calles);
  const { plaza } = ciudad;
  const enPlaza = (x: number, y: number) => x >= plaza.x && x < plaza.x + plaza.ancho && y >= plaza.y && y < plaza.y + plaza.alto;
  const lotes = new Set(ciudad.edificios.flatMap((e) => Array.from({ length: e.lado ** 2 }, (_, k) => `${e.x + (k % e.lado)},${e.y + Math.floor(k / e.lado)}`)));
  const enBarrio = (x: number, y: number) => ciudad.barrios.some((b) => x >= b.x && x < b.x + b.ancho && y >= b.y && y < b.y + b.alto);
  for (let y = 0; y < ciudad.alto; y++)
    for (let x = 0; x < ciudad.ancho; x++) {
      const clave = `${x},${y}`;
      const orilla = Math.min(x, y, ciudad.ancho - 1 - x, ciudad.alto - 1 - y);
      if (calles.has(clave)) pintar("#6b7078", x, y);
      else if (enPlaza(x, y)) pintar((x + y) % 2 ? "#e9e2d2" : "#ded5c0", x, y);
      else if (orilla === 0) pintar("#f1dca4", x, y);
      else if (!lotes.has(clave)) {
        pintar((x + y) % 2 ? "#6fbd4c" : "#66b344", x, y);
        const cerca = enBarrio(x, y);
        const t = azar(x, y);
        if (t < (cerca ? 0.13 : orilla < 4 ? 0.2 : 0.3)) {
          const tipo = orilla < 3 ? azar(x, y, 1) * 0.4 : 0.25 + azar(x, y, 1) * 0.75;
          cosas.push({ x, y, a: 1, b: 1, alto: () => 0, dibujar: (c) => arbol(c, x, y, tipo) });
        }
      }
    }
  for (const e of ciudad.edificios) pintar(COLORES[e.barrio].suelo, e.x, e.y, e.lado, e.lado);
  flujos.forEach((_, i) => pintar("#b48a5a", inicioPuerto + i * MUELLE, agua - 1, 0.8, 10));
  const orden = deAtrasAdelante(cosas);

  // ---- Cars go around each district. They are scenery.
  const autos = ciudad.barrios.flatMap((b, i) => {
    const [x0, y0, a, h] = [b.x - 1, b.y - 1, b.ancho + 1, b.alto + 1];
    return [0, 1, 2].map((k) => ({ x0, y0, a, h, s: azar(i, k) * 2 * (a + h), v: 0.6 + azar(k, i) * 0.7, color: ["#ce1126", "#ffffff", "#f7c531", "#00247d", "#2b2f3a"][(i + k * 2) % 5] }));
  });
  const lugar = (q: (typeof autos)[number], t: number): [number, number, boolean] => {
    let s = (q.s + t * q.v) % (2 * (q.a + q.h));
    if (s < q.a) return [q.x0 + s, q.y0, true];
    if ((s -= q.a) < q.h) return [q.x0 + q.a, q.y0 + s, false];
    if ((s -= q.h) < q.a) return [q.x0 + q.a - s, q.y0 + q.h, true];
    return [q.x0, q.y0 + q.h - (s - q.a), false];
  };

  // ---- Camera
  const encuadre = (v: Vista) => {
    // Corners that must be visible, in pixels of the world
    const [x0, y0, x1, y1] =
      v === "gasto"
        ? [-ciudad.alto * TX, -210, ciudad.ancho * TX, (ciudad.ancho + ciudad.alto) * TY]
        : [px(plaza.x - 2, agua + 10), py(plaza.x, plaza.y, 150), px(inicioPuerto + flujos.length * MUELLE + 1, agua - 4), py(inicioPuerto + flujos.length * MUELLE, agua + 10)];
    const [w, h] = [ancho - margenDer, alto - margenAbajo];
    const cabe = Math.min(w / (x1 - x0), h / (y1 - y0)) * 0.94;
    // On a phone the whole city would be tiny: start closer, at the centre.
    const z = Math.max(cabe, v === "gasto" ? 0.42 : 0.4);
    return { x: (x0 + x1) / 2 + margenDer / 2 / z, y: (y0 + y1) / 2 + margenAbajo / 2 / z, z };
  };
  const volarA = (a: typeof camara) => {
    if (primera || sinMovimiento) {
      Object.assign(camara, a);
      destino = null;
    } else destino = a;
    sucio = true;
  };
  const limitar = () => {
    camara.z = Math.min(4, Math.max(0.22, camara.z));
    camara.x = Math.min(ciudad.ancho * TX, Math.max(-ciudad.alto * TX, camara.x));
    camara.y = Math.min((ciudad.ancho + ciudad.alto + 12) * TY, Math.max(-220, camara.y));
  };
  const zoom = (factor: number, X = (ancho - margenDer) / 2, Y = (alto - margenAbajo) / 2) => {
    destino = null;
    const antes = camara.z;
    camara.z *= factor;
    limitar();
    const k = 1 / antes - 1 / camara.z;
    camara.x += (X - ancho / 2) * k;
    camara.y += (Y - alto / 2) * k;
    sucio = true;
  };
  const pantalla = (X: number, Y: number): [number, number] => [(X - camara.x) * camara.z + ancho / 2, (Y - camara.y) * camara.z + alto / 2];

  function bajoElCursor(X: number, Y: number): string | null {
    const [wx, wy] = [(X - ancho / 2) / camara.z + camara.x, (Y - alto / 2) / camara.z + camara.y];
    for (let i = orden.length - 1; i >= 0; i--) {
      const o = orden[i];
      if (!o.id || (o.id.includes(":") && !hayDato(o.id))) continue;
      const h = o.alto();
      const [izq, der] = [px(o.x, o.y + o.b), px(o.x + o.a, o.y)];
      if (wx < izq || wx > der) continue;
      // Outline of the box: the top edge and the bottom edge at this column
      const arriba = wx < px(o.x, o.y) ? py(o.x, o.y) + (px(o.x, o.y) - wx) / 2 : py(o.x, o.y) + (wx - px(o.x, o.y)) / 2;
      const frente = px(o.x + o.a, o.y + o.b);
      const abajo = py(o.x + o.a, o.y + o.b) - Math.abs(wx - frente) / 2;
      if (wy >= arriba - h && wy <= abajo) return o.id;
    }
    return null;
  }

  // ---- Drawing
  function cartel(texto: string, sub: string, X: number, Y: number, ocupado: [number, number, number, number][], fuerte: boolean, forzar = false, debajo = false): boolean {
    const t = fuerte ? 13 : 12;
    c.font = `700 ${t}px ${letra}`;
    const w1 = c.measureText(texto).width;
    c.font = `500 ${t}px ${letra}`;
    const w2 = sub ? c.measureText(sub).width : 0;
    const w = Math.max(w1, w2) + 12;
    const h = sub ? t * 2 + 9 : t + 8;
    let [x, y] = [X - w / 2, debajo ? Y + 5 : Y - h - 5];
    if (forzar) {
      x = Math.min(Math.max(4, x), ancho - w - 4);
      y = Math.max(4, y);
    } else if (x < 2 || y < 2 || x + w > ancho - 2 || Y > alto) return false;
    if (!forzar && ocupado.some(([a, b, m, n]) => x < a + m + 3 && x + w + 3 > a && y < b + n + 3 && y + h + 3 > b)) return false;
    ocupado.push([x, y, w, h]);
    c.fillStyle = fuerte ? "#0e1530" : "rgba(255,255,255,.94)";
    c.fillRect(x, y, w, h);
    c.beginPath();
    const pie = debajo ? y : y + h;
    c.moveTo(X - 4, pie);
    c.lineTo(X, debajo ? pie - 5 : pie + 5);
    c.lineTo(X + 4, pie);
    c.fill();
    c.textAlign = "center";
    c.textBaseline = "top";
    c.fillStyle = fuerte ? "#fff" : "#0e1530";
    c.font = `700 ${t}px ${letra}`;
    c.fillText(texto, x + w / 2, y + 5);
    if (sub) {
      c.font = `500 ${t}px ${letra}`;
      c.fillText(sub, x + w / 2, y + t + 7);
    }
    return true;
  }

  const letrero = (id: string): [string, string] => {
    const e = edificios.get(id);
    if (e) return [e.corto, colones(e.anios[anio] ?? 0)];
    const f = flujos.find((f) => idFlujo(f) === id);
    if (f) {
      const v = valorEn(f, anio);
      return [f.nombre, v === undefined ? `sin dato de ${anio}` : dolares(v)];
    }
    const p = pilas.find((p) => idPila(p) === id)!;
    const d = datoEn(p, anio);
    if (!d) return [p.nombre, `sin dato de ${anio}`];
    return [p.nombre, `${p.unidad}${numero(d.valor, p.unidad ? 0 : 1)}${d.fecha ? `, al ${fecha(d.fecha, true)}` : ""}`];
  };
  const porId = new Map(orden.filter((o) => o.id).map((o) => [o.id!, o]));
  const punta = (o: Cosa) => pantalla(px(o.x + o.a / 2, o.y + o.b / 2), py(o.x + o.a / 2, o.y + o.b / 2, o.alto()));

  const frente = (o: Cosa) => pantalla(px(o.x + o.a / 2, o.y + o.b), py(o.x + o.a / 2, o.y + o.b));

  function volcan(t: number) {
    // Cone at the back of the island, on its own piece of land
    const [Y, h] = [py(-3, -3), 150];
    c.fillStyle = "#f1dca4";
    c.beginPath();
    c.ellipse(0, Y, 236, 62, 0, 0, 7);
    c.fill();
    const ladera = (de: number, a: number, claro: string, oscuro: string) => {
      const medio = (k: number) => 222 * (1 - k) ** 1.45 + 17;
      for (const [lado, color] of [[-1, claro], [1, oscuro]] as const) {
        c.fillStyle = color;
        c.beginPath();
        c.moveTo(0, Y - h * a);
        for (let k = a; k >= de - 0.001; k -= 0.05) c.lineTo(lado * medio(k), Y - h * k);
        c.quadraticCurveTo(lado * medio(de) * 0.75, Y - h * de + medio(de) * 0.25, 0, Y - h * de + medio(de) * 0.25);
        c.fill();
      }
    };
    ladera(0, 1, "#5fae45", "#438c37");
    ladera(0.45, 1, "#93836f", "#6d5f50");
    c.fillStyle = "#40322a";
    c.beginPath();
    c.ellipse(0, Y - h, 17, 5, 0, 0, 7);
    c.fill();
    for (let i = 0; i < 4; i++) {
      const f = (t / 9 + i / 4) % 1;
      c.fillStyle = `rgba(255,255,255,${0.55 * (1 - f)})`;
      c.beginPath();
      c.ellipse(f * 34, Y - h - 4 - f * 60, 8 + f * 18, 6 + f * 11, 0, 0, 7);
      c.fill();
    }
  }

  function dibujar(t: number) {
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = "#4aa3cf";
    c.fillRect(0, 0, ancho, alto);
    const z = camara.z;
    c.setTransform(dpr * z, 0, 0, dpr * z, dpr * (ancho / 2 - camara.x * z), dpr * (alto / 2 - camara.y * z));
    const [vx0, vx1] = [camara.x - ancho / 2 / z, camara.x + ancho / 2 / z];
    const [vy0, vy1] = [camara.y - alto / 2 / z, camara.y + alto / 2 / z];

    c.strokeStyle = "rgba(255,255,255,.28)";
    c.lineWidth = 1.4;
    c.beginPath();
    for (let i = 0; i < 220; i++) {
      const [x, y] = [-70 + azar(i, 1) * 220, -70 + azar(i, 2) * 220];
      if (x > -2 && y > -2 && x < ciudad.ancho + 1 && y < ciudad.alto + 1) continue;
      const X = px(x, y) + Math.sin(t * 0.7 + i) * 4;
      c.moveTo(X, py(x, y));
      c.quadraticCurveTo(X + 5, py(x, y) - 3, X + 10, py(x, y));
    }
    c.stroke();

    volcan(t);
    caja(c, 0, 0, ciudad.ancho, ciudad.alto, -9, 0, "#b58a56", "#8f6a3e", "#66b344");
    for (const [color, forma] of suelo) {
      c.fillStyle = color;
      c.fill(forma);
    }

    const detalle = z > 0.3;
    const visibles = orden.filter((o) => {
      const [izq, der] = [px(o.x, o.y + o.b), px(o.x + o.a, o.y)];
      return der > vx0 && izq < vx1 && py(o.x + o.a, o.y + o.b) > vy0 && py(o.x, o.y) - o.alto() - 30 < vy1;
    });
    // Each car is drawn just after the last thing that stands behind it.
    const tras = new Map<number, [number, number, boolean, string][]>();
    if (z > 0.35)
      for (const q of autos) {
        const [x, y, h] = lugar(q, sinMovimiento ? 0 : t);
        let i = visibles.length - 1;
        const X = px(x + 0.5, y + 0.5);
        const detras = (o: Cosa) =>
          (o.x + o.a <= x + 0.3 || o.y + o.b <= y + 0.3) && o.x < x + 0.7 && o.y < y + 0.7 && px(o.x, o.y + o.b) < X + 14 && px(o.x + o.a, o.y) > X - 14;
        while (i >= 0 && !detras(visibles[i])) i--;
        tras.set(i, [...(tras.get(i) ?? []), [x, y, h, q.color]]);
      }
    const dibujarAutos = (i: number) =>
      tras.get(i)?.forEach(([x, y, h, color]) => {
        const [a, b] = h ? [0.55, 0.3] : [0.3, 0.55];
        caja(c, x + 0.5 - a / 2, y + 0.5 - b / 2, a, b, 1, 5, color, color, color);
        caja(c, x + 0.5 - a / 4, y + 0.5 - b / 4, a / 2, b / 2, 5, 8, "#34424f", "#25303a", color);
      });
    dibujarAutos(-1);
    visibles.forEach((o, i) => {
      if (o.id && (o.id === elegido || o.id === senalado)) {
        c.fillStyle = o.id === elegido ? "#ffe14d" : "rgba(255,225,77,.6)";
        c.beginPath();
        rombo(c, o.x - 0.3, o.y - 0.3, o.a + 0.6, o.b + 0.6);
        c.fill();
      }
      o.dibujar(c, detalle);
      dibujarAutos(i);
    });

    // ---- Labels, always at reading size
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const ocupado: [number, number, number, number][] = [];
    for (const id of new Set([senalado, elegido])) {
      const o = id && porId.get(id);
      if (!o) continue;
      const [X, Y] = punta(o);
      cartel(...letrero(id), X, Y, ocupado, true, true);
    }
    if (vista === "dolares" || z > 0.9)
      for (const [i, id] of [...pilas.map(idPila), ...flujos.map(idFlujo)].entries()) {
        const o = porId.get(id)!;
        // The stacks are close together: every other label goes on top.
        const debajo = i >= pilas.length || i % 2 === 0;
        if (id !== elegido && id !== senalado && hayDato(id)) cartel(...letrero(id), ...(debajo ? frente(o) : punta(o)), ocupado, false, false, debajo);
      }
    if (vista === "gasto") {
      const lista = [...ciudad.edificios].sort((a, b) => (b.anios[anio] ?? 0) - (a.anios[anio] ?? 0));
      const cuantos = Math.round((ancho < 700 ? 5 : 9) * Math.max(1, z * 1.6) ** 2);
      let puestos = 0;
      for (const e of lista) {
        if (puestos >= cuantos) break;
        if (e.slug !== elegido && e.slug !== senalado && cartel(e.corto, colones(e.anios[anio] ?? 0), ...punta(porId.get(e.slug)!), ocupado, false)) puestos++;
      }
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = `800 ${Math.min(15, 9 + z * 5)}px ${letra}`;
      c.lineWidth = 3.5;
      c.lineJoin = "round";
      for (const b of ciudad.barrios) {
        const [X, Y] = pantalla(px(b.x + b.ancho / 2, b.y + b.alto), py(b.x + b.ancho / 2, b.y + b.alto + 0.6));
        const w = c.measureText(b.nombre).width;
        if (ocupado.some(([a, d, m, n]) => X - w / 2 < a + m && X + w / 2 > a && Y - 8 < d + n && Y + 8 > d)) continue;
        ocupado.push([X - w / 2, Y - 8, w, 16]);
        c.strokeStyle = "rgba(14,21,48,.85)";
        c.strokeText(b.nombre, X, Y);
        c.fillStyle = "#fff";
        c.fillText(b.nombre, X, Y);
      }
    }
  }

  let [cuadro, ultimo] = [0, 0];
  function paso(ms: number) {
    cuadro = requestAnimationFrame(paso);
    let mueve = sucio;
    for (const v of valores.values()) {
      const d = v.meta - v.actual;
      if (d === 0) continue;
      v.actual = sinMovimiento || primera || Math.abs(d) < 0.004 ? v.meta : v.actual + d * 0.13;
      mueve = true;
    }
    if (destino) {
      for (const k of ["x", "y", "z"] as const) camara[k] += (destino[k] - camara[k]) * 0.12;
      if (Math.abs(destino.x - camara.x) + Math.abs(destino.y - camara.y) < 0.5 && Math.abs(destino.z - camara.z) < 0.002) destino = null;
      mueve = true;
    }
    // The scenery moves at 24 frames per second. With reduced motion nothing is redrawn unless it changes.
    if (!mueve && (sinMovimiento || ms - ultimo < 41)) return;
    ultimo = ms;
    sucio = primera = false;
    dibujar(ms / 1000);
  }

  // ---- Pointer, touch and keyboard
  const dedos = new Map<number, [number, number]>();
  let [recorrido, separacion] = [0, 0];
  const corte = new AbortController();
  const escuchar = <K extends keyof HTMLElementEventMap>(tipo: K, f: (e: HTMLElementEventMap[K]) => void) =>
    lienzo.addEventListener(tipo, f, { signal: corte.signal, passive: false });
  const punto = (e: PointerEvent | WheelEvent): [number, number] => {
    const r = lienzo.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  if (!opciones.quieto) {
    escuchar("pointerdown", (e) => {
      lienzo.setPointerCapture(e.pointerId);
      dedos.set(e.pointerId, punto(e));
      if (dedos.size === 1) recorrido = 0;
      separacion = 0;
      destino = null;
    });
    escuchar("pointermove", (e) => {
      const p = punto(e);
      const antes = dedos.get(e.pointerId);
      if (!antes) {
        const id = bajoElCursor(...p);
        if (id !== senalado) [senalado, sucio] = [id, true];
        lienzo.style.cursor = id ? "pointer" : "grab";
        return;
      }
      const n = dedos.size;
      camara.x -= (p[0] - antes[0]) / camara.z / n;
      camara.y -= (p[1] - antes[1]) / camara.z / n;
      recorrido += Math.abs(p[0] - antes[0]) + Math.abs(p[1] - antes[1]);
      dedos.set(e.pointerId, p);
      if (n === 2) {
        const [a, b] = [...dedos.values()];
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (separacion) zoom(d / separacion, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
        separacion = d;
      }
      limitar();
      sucio = true;
    });
    escuchar("pointerup", (e) => {
      const solo = dedos.size === 1;
      dedos.delete(e.pointerId);
      separacion = 0;
      if (solo && recorrido < 8) opciones.alElegir?.(bajoElCursor(...punto(e)));
    });
    escuchar("pointercancel", (e) => {
      dedos.delete(e.pointerId);
      separacion = 0;
    });
    escuchar("pointerleave", () => {
      if (senalado) [senalado, sucio] = [null, true];
    });
    escuchar("wheel", (e) => {
      e.preventDefault();
      zoom(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * (e.ctrlKey ? 0.012 : 0.004)), ...punto(e));
    });
    escuchar("keydown", (e) => {
      const d = 60 / camara.z;
      const mover: Record<string, () => void> = {
        ArrowLeft: () => (camara.x -= d),
        ArrowRight: () => (camara.x += d),
        ArrowUp: () => (camara.y -= d),
        ArrowDown: () => (camara.y += d),
        "+": () => zoom(1.25),
        "-": () => zoom(0.8),
      };
      if (!mover[e.key]) return;
      e.preventDefault();
      destino = null;
      mover[e.key]();
      limitar();
      sucio = true;
    });
  }

  const medir = () => {
    const r = lienzo.getBoundingClientRect();
    dpr = Math.min(2, devicePixelRatio || 1);
    [ancho, alto] = [r.width, r.height];
    [lienzo.width, lienzo.height] = [Math.round(ancho * dpr), Math.round(alto * dpr)];
    if (primera || opciones.quieto) Object.assign(camara, encuadre(vista));
    sucio = true;
  };
  const tamano = new ResizeObserver(medir);
  medir();
  tamano.observe(lienzo);
  cuadro = requestAnimationFrame(paso);

  return {
    poner(v, a) {
      [vista, anio, sucio] = [v, a, true];
      const meta = (id: string, m: number) => valores.set(id, { actual: valores.get(id)?.actual ?? 0, meta: m });
      for (const e of ciudad.edificios) meta(e.slug, altura(e, String(a)));
      for (const f of flujos) meta(idFlujo(f), (valorEn(f, a) ?? 0) / CONTENEDOR);
      for (const p of pilas) meta(idPila(p), (valorEn(p, a) ?? 0) / p.pieza);
    },
    elegir(id, volar = true) {
      [elegido, sucio] = [id, true];
      const o = id && porId.get(id);
      if (!o || !volar) return;
      const z = Math.max(camara.z, o.a > 2 ? 0.9 : 1.5);
      const subir = Math.min((valores.get(id)?.meta ?? 0) * TZ, 260) / 2;
      volarA({ x: px(o.x + o.a / 2, o.y + o.b / 2) + margenDer / 2 / z, y: py(o.x + o.a / 2, o.y + o.b / 2) - subir + margenAbajo / 2 / z, z });
    },
    encuadrar: (v) => volarA(encuadre(v)),
    acercar: (f) => zoom(f),
    margen(derecha, abajo) {
      [margenDer, margenAbajo] = [derecha, abajo];
      if (primera) Object.assign(camara, encuadre(vista));
    },
    destruir() {
      cancelAnimationFrame(cuadro);
      tamano.disconnect();
      corte.abort();
    },
  };
}
