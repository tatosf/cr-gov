import { api } from "@/lib/api";
import { partido } from "@/lib/nombres";

export const dynamic = "force-static";

/** Índice del buscador: n = nombre, t = tipo, u = dirección. */
export async function GET() {
  const [asamblea, compras] = await Promise.all([api.asamblea(), api.compras()]);
  return Response.json([
    ...asamblea.diputados.map((d) => ({ n: d.nombre, t: `Diputación, ${partido(d.partido).nombre}`, u: `/asamblea/${d.slug}` })),
    ...compras.instituciones.map((i) => ({ n: i.nombre, t: "Contrataciones de la institución", u: `/contrataciones/${i.slug}` })),
  ]);
}
