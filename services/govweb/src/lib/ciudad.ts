import { normal } from "./formato.ts";

/** Each cube is worth this much, so the volume of a building is proportional to what the institution awarded. */
export const CUBO = 500_000_000;

/** Districts, in the order they are tried. SICOP has no such field: this groups institutions by their name. */
const REGLAS: [clave: string, nombre: string, patron: RegExp][] = [
  ["deporte", "Deporte", /^comite (cantonal|olimpico)|deporte y la recreacion|estadio/],
  ["municipal", "Municipalidades", /^municipalidad|^(concejo|consejo) municipal|federacion municipal|gobiernos locales|fomento y asesoria municipal/],
  ["comunidad", "Asociaciones y juntas locales", /^aso(c|\.)|^temporalidades|cementerio|^junta de educacion|ciudad de los ninos|cruz roja/],
  ["finanzas", "Bancos y seguros", /^bn |^bcr |^popular |^ins |^banco|^instituto nacional de seguros|pensiones|banprocesa|banca para el desarrollo|^fideicomiso inmobiliario judesur|conape|prestamos para educacion/],
  ["servicios", "Electricidad, agua y telecomunicaciones", /electric|acueductos|energia|fuerza y luz|servicios publicos|radiografica|telecom|fonatel|petroleo|hidro|toro 3|\bice\b|correos|radio y television|aguas subterraneas/],
  ["transporte", "Obras y transporte", /vial|transport|ferrocarril|puertos|portuaria|aviacion|aeropuerto|concesiones|corredor/],
  ["salud", "Salud y asistencia social", /salud|hospital|ccss|social(?! migratorio)|infancia|nutricion|adulto mayor|persona adulta|alcoholismo|discapacidad|mujeres|\bimas\b|ctams/],
  ["educacion", "Educación y ciencia", /universi|educacion|colegio|aprendizaje|tecnologi|rectores|uladislao|estadistica|innovacion|metrologia|academ|tecnologica/],
  ["justicia", "Poderes, seguridad y justicia", /judicial|justicia|asamblea legislativa|elecciones|contraloria|defensoria|procuraduria|presidencia|seguridad|policia|migra|registr|emergencia|bomberos|drogas|notariado|jadgme|datos de los habitantes/],
  ["cultura", "Cultura y turismo", /\bcultura|museo|teatro|musica|cine|archivo|editorial|turismo|parque|imprenta|persona joven|figueres/],
  ["agro", "Agricultura y ambiente", /agric|agro|rural|ganad|arrocera|pesca|acuicultura|fitosanitario|animal|ambient|conservacion|forestal|biodiversidad|fonafifo|semillas|cafetalera|cana de azucar|horti|pina|clubes 4-s|produccion/],
];
const OTRAS: [string, string] = ["otras", "Otras instituciones"];

export function barrioDe(nombre: string): string {
  const n = normal(nombre);
  return (REGLAS.find(([, , patron]) => patron.test(n)) ?? OTRAS)[0];
}

export interface Edificio {
  slug: string;
  nombre: string;
  /** For the labels on the map. */
  corto: string;
  barrio: string;
  /** Northmost corner of the lot and its side, in tiles. */
  x: number;
  y: number;
  lado: number;
  /** Colones awarded each year. */
  anios: Record<string, number>;
}
export interface Barrio {
  clave: string;
  nombre: string;
  x: number;
  y: number;
  ancho: number;
  alto: number;
}
export interface Ciudad {
  /** The ground takes tiles from 0 to these. Outside is sea. */
  ancho: number;
  alto: number;
  barrios: Barrio[];
  /** Block kept free for the exchange rate and price figures. */
  plaza: Omit<Barrio, "clave" | "nombre">;
  edificios: Edificio[];
  /** Road tiles, as "x,y". */
  calles: string[];
  anios: string[];
}

/** Side of the lot. It depends on the best year, so a building grows and shrinks only in height. */
export function lado(mayor: number): number {
  const cubos = mayor / CUBO;
  return cubos <= 5 ? 1 : cubos <= 32 ? 2 : cubos <= 90 ? 3 : cubos <= 240 ? 4 : 6;
}

/** Height in cubes. It can have decimals. */
export const altura = (e: Pick<Edificio, "lado" | "anios">, anio: string) => (e.anios[anio] ?? 0) / CUBO / e.lado ** 2;

const PLAZA = "plaza";
const COSTA = 4;
const CALLE = 1;
const AVENIDA = 2;

type Lote = Omit<Edificio, "x" | "y">;

/** Puts boxes in rows from left to right. */
function enFilas<T>(cosas: T[], medir: (c: T) => { ancho: number; alto: number }, tope: number, separar: number, entreFilas: number) {
  let [x, y, fila, ancho] = [0, 0, 0, 0];
  const puestas = cosas.map((c) => {
    const m = medir(c);
    if (x > 0 && x + m.ancho > tope) [x, y, fila] = [0, y + fila + entreFilas, 0];
    const lugar = { cosa: c, x, y };
    x += m.ancho + separar;
    fila = Math.max(fila, m.alto);
    ancho = Math.max(ancho, x - separar);
    return lugar;
  });
  return { puestas, ancho, alto: y + fila };
}

/** Short name for the map. The district sign already says what kind of institution it is. */
export function corto(nombre: string, siglas: Map<string, string>): string {
  const sigla = siglas.get(normal(nombre));
  if (sigla) return sigla;
  const n = nombre
    .replace(/^(Municipalidad|(Concejo|Consejo) Municipal( de Distrito)?) (de la|del|de) /i, "")
    .replace(/^Comit[eé] Cantonal de Deportes? y (la )?Recreaci[oó]n(es)?( de la Municipalidad)? (de la|del|de) /i, "")
    .replace(/^Cantón Central de |^Corte Suprema de Justicia-/, "")
    .replace(/ S\.A\.$/, "");
  return n.length > 30 ? `${n.slice(0, 28).trim()}…` : n;
}

/** Lays out the city. The same data always gives the same city. */
export function trazar(
  instituciones: { slug: string; nombre: string; anios: { anio: number; monto: number }[] }[],
  siglas = new Map<string, string>(),
): Ciudad {
  const lotes: Lote[] = instituciones.map((i) => ({
    slug: i.slug,
    nombre: i.nombre,
    corto: corto(i.nombre, siglas),
    barrio: barrioDe(i.nombre),
    lado: lado(Math.max(...i.anios.map((a) => a.monto))),
    anios: Object.fromEntries(i.anios.map((a) => [a.anio, a.monto])),
  }));
  const total = (l: Lote) => Object.values(l.anios).reduce((s, m) => s + m, 0);
  const cuadras = [...REGLAS.map(([clave, nombre]) => [clave, nombre] as const), OTRAS]
    .map(([clave, nombre]) => {
      const suyos = lotes.filter((l) => l.barrio === clave).sort((a, b) => b.lado - a.lado || total(b) - total(a) || a.slug.localeCompare(b.slug));
      const area = suyos.reduce((s, l) => s + (l.lado + 1) ** 2, 0);
      return { clave, nombre, ...enFilas(suyos, (l) => ({ ancho: l.lado, alto: l.lado }), Math.max(6, Math.ceil(Math.sqrt(area * 1.3))), 1, CALLE + 1) };
    })
    .filter((c) => c.puestas.length)
    .sort((a, b) => b.alto - a.alto || b.ancho - a.ancho);
  cuadras.push({ clave: PLAZA, nombre: "", puestas: [], ancho: 17, alto: 9 });
  const area = cuadras.reduce((s, c) => s + (c.ancho + AVENIDA) * (c.alto + AVENIDA), 0);
  const plano = enFilas(cuadras, (c) => c, Math.ceil(Math.sqrt(area * 1.15)), AVENIDA + 1, AVENIDA + 1);

  const borde = COSTA + AVENIDA;
  const [ancho, alto] = [plano.ancho + borde * 2, plano.alto + borde * 2];
  const barrios = plano.puestas.map(({ cosa, x, y }) => ({ clave: cosa.clave, nombre: cosa.nombre, x: x + borde, y: y + borde, ancho: cosa.ancho, alto: cosa.alto }));
  const edificios = plano.puestas.flatMap(({ cosa, x, y }) => cosa.puestas.map((p) => ({ ...p.cosa, x: x + borde + p.x, y: y + borde + p.y })));

  const ocupadas = new Set(edificios.flatMap((e) => Array.from({ length: e.lado ** 2 }, (_, k) => `${e.x + (k % e.lado)},${e.y + Math.floor(k / e.lado)}`)));
  const calles = new Set<string>();
  const camino = (x0: number, y0: number, x1: number, y1: number) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (!ocupadas.has(`${x},${y}`)) calles.add(`${x},${y}`);
  };
  for (const { cosa } of plano.puestas) {
    const b = barrios.find((o) => o.clave === cosa.clave)!;
    // A ring around the district and a street in front of each row of buildings.
    camino(b.x - 1, b.y - 1, b.x + b.ancho, b.y - 1);
    camino(b.x - 1, b.y + b.alto, b.x + b.ancho, b.y + b.alto);
    camino(b.x - 1, b.y - 1, b.x - 1, b.y + b.alto);
    camino(b.x + b.ancho, b.y - 1, b.x + b.ancho, b.y + b.alto);
    for (const fila of new Set(cosa.puestas.map((p) => p.y))) if (fila > 0) camino(b.x, b.y + fila - 1, b.x + b.ancho - 1, b.y + fila - 1);
  }
  const anios = [...new Set(edificios.flatMap((e) => Object.keys(e.anios)))].sort();
  const plaza = barrios.find((b) => b.clave === PLAZA)!;
  return { ancho, alto, barrios: barrios.filter((b) => b !== plaza), plaza, edificios, calles: [...calles], anios };
}

interface Caja {
  x: number;
  y: number;
  a: number;
  b: number;
}

/** Sorts boxes on the ground from back to front, so the nearest is drawn last. */
export function deAtrasAdelante<T extends Caja>(cajas: T[]): T[] {
  // With "a" further left and "b" further right in the drawing, neither covers the other and any order works.
  const detras = (p: Caja, q: Caja) => p.x + p.a <= q.x || p.y + p.b <= q.y;
  const vistas = new Set<T>();
  const orden: T[] = [];
  const visitar = (c: T) => {
    if (vistas.has(c)) return;
    vistas.add(c);
    for (const otra of cajas) if (otra !== c && !vistas.has(otra) && detras(otra, c) && !detras(c, otra)) visitar(otra);
    orden.push(c);
  };
  [...cajas].sort((p, q) => p.x + p.y - q.x - q.y).forEach(visitar);
  return orden;
}
