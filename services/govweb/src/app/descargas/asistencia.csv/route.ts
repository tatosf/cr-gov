import { api } from "@/lib/api";
import { csv } from "@/lib/formato";
import { ASISTENCIA } from "@/lib/votos";

export const dynamic = "force-static";

/** One row per session and one column per deputy. */
export async function GET() {
  const [{ diputados }, v] = await Promise.all([api.asamblea(), api.votaciones()]);
  const nombres = new Map(diputados.map((d) => [d.slug, d.nombre]));
  const filas = v.sesiones.map((s) => ({
    fecha: s.fecha,
    tipo: s.tipo,
    sesion: s.numero,
    ...Object.fromEntries(v.diputados.map((slug, i) => [nombres.get(slug)!, ASISTENCIA[s.asistencia[i]]])),
  }));
  return new Response(csv(filas), { headers: { "Content-Type": "text/csv; charset=utf-8" } });
}
