import type { Votaciones } from "@cr-gov/api-client";

export type Sesion = Votaciones["sesiones"][number];

/** The API sends one letter per deputy. */
export const VOTO: Record<string, string> = {
  F: "A favor",
  C: "En contra",
  N: "No votó",
  A: "No aparece en la votación",
  X: "Sin dato: el acta no da los nombres de quienes no votaron",
};
export const ASISTENCIA: Record<string, string> = {
  P: "Presente",
  V: "Votó, pero no figura en la lista de presentes",
  A: "No figura en la lista de presentes",
};

export const nombreSesion = (s: Sesion) => `Sesión ${s.tipo.toLowerCase()} n.º ${s.numero}`;

/** Sessions of a deputy, newest first: from the first act that names them and, if they left, up to the last one. */
export function sesionesDe(sesiones: Sesion[], i: number, activo: boolean): Sesion[] {
  const figura = (s: Sesion) => s.asistencia[i] !== "A";
  const primera = sesiones.findLastIndex(figura);
  return primera < 0 ? [] : sesiones.slice(activo ? 0 : sesiones.findIndex(figura), primera + 1);
}

export interface Resumen {
  sesiones: number;
  presente: number;
  favor: number;
  contra: number;
  noVoto: number;
  noAparece: number;
}

export function resumir(v: Votaciones, slug: string, activo: boolean): Resumen {
  const i = v.diputados.indexOf(slug);
  const suyas = sesionesDe(v.sesiones, i, activo);
  const ids = new Set(suyas.map((s) => s.id));
  const letras = v.votaciones.filter((x) => ids.has(x.sesion)).map((x) => x.votos[i]);
  const contar = (l: string) => letras.filter((x) => x === l).length;
  return {
    sesiones: suyas.length,
    presente: suyas.filter((s) => s.asistencia[i] !== "A").length,
    favor: contar("F"),
    contra: contar("C"),
    noVoto: contar("N"),
    noAparece: contar("A"),
  };
}

export const idVotacion = (v: { sesion: string; orden: number }) => `${v.sesion}:${v.orden}`;

/** Votes equal to the visitor's, out of those where the deputy voted for or against. */
export function coincidencias(mios: Record<string, string>, votos: Map<string, string>, i: number) {
  const suyos = Object.entries(mios)
    .map(([id, mio]) => ({ mio, suyo: votos.get(id)?.[i] }))
    .filter(({ suyo }) => suyo === "F" || suyo === "C");
  return { iguales: suyos.filter(({ mio, suyo }) => mio === suyo).length, total: suyos.length };
}
