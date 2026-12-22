import { api } from "@/lib/api";
import { csv } from "@/lib/formato";
import { VOTO } from "@/lib/votos";

export const dynamic = "force-static";

/** One row per vote and one column per deputy. */
export async function GET() {
  const [{ diputados }, v] = await Promise.all([api.asamblea(), api.votaciones()]);
  const nombres = new Map(diputados.map((d) => [d.slug, d.nombre]));
  const sesiones = new Map(v.sesiones.map((s) => [s.id, s]));
  const filas = v.votaciones.map((x) => {
    const s = sesiones.get(x.sesion)!;
    return {
      fecha: s.fecha,
      tipo: s.tipo,
      sesion: s.numero,
      propuesta: x.propuesta,
      expediente: x.expediente ?? "",
      resultado: x.resultado ?? "",
      conteo_anunciado_distinto: x.anuncio ?? "",
      ...Object.fromEntries(v.diputados.map((slug, i) => [nombres.get(slug)!, x.votos[i] === "X" ? "Sin dato" : VOTO[x.votos[i]]])),
    };
  });
  return new Response(csv(filas), { headers: { "Content-Type": "text/csv; charset=utf-8" } });
}
