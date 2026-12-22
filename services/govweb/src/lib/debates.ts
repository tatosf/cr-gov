import type { Votaciones } from "@cr-gov/api-client";
import type { Debate } from "@/components/Proyecto";
import { api } from "./api";
import { titulo } from "./formato";
import { personas } from "./nombres";
import { esDebate, porSemana } from "./semanas";
import { idVotacion } from "./votos";

type Votacion = Votaciones["votaciones"][number];

export const aDebate = (v: Votacion & { fecha: string }, titulos: Record<string, string>): Debate => ({
  id: idVotacion(v),
  expediente: v.expediente!,
  titulo: titulos[v.expediente!] ? titulo(titulos[v.expediente!]) : `Expediente ${v.expediente}`,
  etapa: v.propuesta.startsWith("PRIMER") ? "Primer debate" : "Segundo debate",
  fecha: v.fecha,
  resultado: v.resultado,
  anuncio: v.anuncio,
  votos: v.votos,
});

export const semanas = async () => porSemana(await api.votaciones(), await api.semanas());

/** The deputies in the order of the letters of each vote. */
export async function personasEnOrden() {
  const [{ diputados }, v] = await Promise.all([api.asamblea(), api.votaciones()]);
  const porSlug = new Map(personas(diputados).map((p) => [p.slug, p]));
  return v.diputados.map((slug) => porSlug.get(slug)!);
}

/** The latest debate of every bill, newest first. */
export async function ultimosDebates(): Promise<Debate[]> {
  const v = await api.votaciones();
  const fechas = new Map(v.sesiones.map((s) => [s.id, s.fecha]));
  const todos = v.votaciones.filter(esDebate).map((x) => ({ ...x, fecha: fechas.get(x.sesion)! }));
  const ultimos = new Map(todos.sort((a, b) => a.fecha.localeCompare(b.fecha)).map((x) => [x.expediente, x]));
  return [...ultimos.values()].sort((a, b) => b.fecha.localeCompare(a.fecha)).map((x) => aDebate(x, v.expedientes));
}
