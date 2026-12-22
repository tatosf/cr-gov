import { api } from "@/lib/api";
import { csv } from "@/lib/formato";

export const dynamic = "force-static";

const PAGINA = 500;

export async function GET() {
  const { total, contratos } = await api.contratos({ limite: PAGINA });
  for (let desde = PAGINA; desde < total; desde += PAGINA) contratos.push(...(await api.contratos({ limite: PAGINA, desde })).contratos);
  if (contratos.length !== total) throw new Error(`Got ${contratos.length} contracts of ${total}`);
  const filas = contratos.map(({ fecha, institucion, proveedor, descripcion, tipo, procedimiento, monto }) => ({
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
