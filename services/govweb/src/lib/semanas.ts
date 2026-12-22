import type { SemanaCompras, Votaciones } from "@cr-gov/api-client";
import type { Sesion } from "./votos.ts";

type Votacion = Votaciones["votaciones"][number];
export interface Tema {
  expediente: string | null;
  votaciones: Votacion[];
}
export interface Semana {
  inicio: string;
  fin: string;
  sesiones: Sesion[];
  /** Votes on a whole bill, in first or second debate. */
  debates: (Votacion & { fecha: string })[];
  /** Every other vote, by bill. */
  mociones: Tema[];
  compras: SemanaCompras | undefined;
}

export function sumarDias(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Monday of that week. */
export const lunes = (iso: string) => sumarDias(iso, -((new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7));

export const esDebate = (v: Votacion) => v.expediente !== null && /^(PRIMER|SEGUNDOS?) DEBATE/.test(v.propuesta);

/** Weeks with a session or an award, newest first. */
export function porSemana(v: Votaciones, compras: SemanaCompras[]): Semana[] {
  const sesiones = Map.groupBy(v.sesiones, (s) => lunes(s.fecha));
  const votos = Map.groupBy(v.votaciones, (x) => x.sesion);
  const inicios = [...new Set([...sesiones.keys(), ...compras.map((c) => c.inicio)])].sort().reverse();
  return inicios.map((inicio) => {
    const suyas = (sesiones.get(inicio) ?? []).toReversed();
    const todas = suyas.flatMap((s) => (votos.get(s.id) ?? []).map((x) => ({ ...x, fecha: s.fecha })));
    const mociones = Map.groupBy(
      todas.filter((x) => !esDebate(x)),
      (x) => x.expediente,
    );
    return {
      inicio,
      fin: sumarDias(inicio, 6),
      sesiones: suyas,
      debates: todas.filter(esDebate),
      mociones: [...mociones].map(([expediente, votaciones]) => ({ expediente, votaciones })).sort((a, b) => b.votaciones.length - a.votaciones.length),
      compras: compras.find((c) => c.inicio === inicio),
    };
  });
}

/** "14 al 20 de diciembre de 2026", "28 de setiembre al 4 de octubre de 2026" */
export function rango({ inicio, fin }: { inicio: string; fin: string }, fecha: (iso: string) => string): string {
  const [a, b] = [fecha(inicio), fecha(fin)];
  if (inicio.slice(0, 7) === fin.slice(0, 7)) return `${Number(inicio.slice(8))} al ${b}`;
  return `${inicio.slice(0, 4) === fin.slice(0, 4) ? a.replace(/ de \d{4}$/, "") : a} al ${b}`;
}
