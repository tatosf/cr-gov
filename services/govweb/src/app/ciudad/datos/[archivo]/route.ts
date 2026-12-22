import { api } from "@/lib/api";

export const dynamic = "force-static";
export const dynamicParams = false;

/** What the window of a building shows. */
export interface FichaInstitucion {
  total: number;
  proveedores: { nombre: string; monto: number }[];
  contratos: { descripcion: string; proveedor: string; monto: number; fecha: string }[];
}

export async function generateStaticParams() {
  return (await api.compras()).instituciones.map(({ slug }) => ({ archivo: `${slug}.json` }));
}

export async function GET(_: Request, { params }: { params: Promise<{ archivo: string }> }) {
  const slug = (await params).archivo.replace(/\.json$/, "");
  const [i, { total, contratos }] = await Promise.all([api.institucion(slug), api.contratos({ institucion: slug, limite: 5 })]);
  const ficha: FichaInstitucion = {
    total,
    proveedores: i.proveedores.slice(0, 5).map(({ nombre, monto }) => ({ nombre, monto })),
    contratos: contratos.map(({ descripcion, proveedor, monto, fecha }) => ({ descripcion, proveedor, monto, fecha })),
  };
  return Response.json(ficha);
}
