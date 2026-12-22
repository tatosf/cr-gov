import { api } from "@/lib/api";
import { csv } from "@/lib/formato";

export const dynamic = "force-static";

export async function GET() {
  const filas = (await api.compras()).instituciones.flatMap((i) =>
    i.anios.map(({ anio, monto }) => ({ cedula: i.cedula, institucion: i.nombre, anio, monto_crc: monto })),
  );
  return new Response(csv(filas), { headers: { "Content-Type": "text/csv; charset=utf-8" } });
}
