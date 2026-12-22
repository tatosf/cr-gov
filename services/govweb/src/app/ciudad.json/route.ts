import estructura from "@/data/estructura.json";
import { api } from "@/lib/api";
import { trazar } from "@/lib/ciudad";
import { flujos, pilas } from "@/lib/dolares";
import { normal } from "@/lib/formato";
import type { Datos } from "@/lib/mundo";

export const dynamic = "force-static";

/** Everything the map needs to draw itself. */
export async function GET() {
  const [compras, { indicadores, tipo_cambio }] = await Promise.all([api.compras(), api.economia()]);
  const siglas = new Map(estructura.filter((e) => e.sigla.length <= 12).map((e) => [normal(e.nombre), e.sigla]));
  const datos: Datos = { ciudad: trazar(compras.instituciones, siglas), flujos: flujos(indicadores), pilas: pilas(indicadores, tipo_cambio.at(-1)!) };
  return Response.json(datos);
}
