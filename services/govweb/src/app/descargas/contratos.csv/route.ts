import { api } from "@/lib/api";
import { csv } from "@/lib/formato";

export const dynamic = "force-static";

export async function GET() {
  const filas = (await api.contratos({ limite: 500 })).contratos.map(({ fecha, institucion, proveedor, descripcion, tipo, procedimiento, monto }) => ({
    fecha,
    institucion,
    proveedor,
    descripcion,
    tipo,
    procedimiento,
    monto_crc: monto,
  }));
  return new Response(csv(filas), { headers: { "Content-Type": "text/csv; charset=utf-8" } });
}
