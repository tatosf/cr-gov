import type { Metadata } from "next";
import { TablaContratos } from "@/components/TablaContratos";
import { Barras, Cifras, Encabezado, Fuente, Seccion } from "@/components/ui";
import { api } from "@/lib/api";
import { colones, porcentaje } from "@/lib/formato";

export const dynamicParams = false;

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  return (await api.compras()).instituciones.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug: ruta } = await params;
  const i = (await api.compras()).instituciones.find(({ slug }) => slug === ruta)!;
  return { title: `${i.nombre}: contrataciones`, description: `${i.nombre} adjudicó ${colones(i.total)} en SICOP desde 2023. Vea a quién le compra.` };
}

export default async function PaginaInstitucion({ params }: Props) {
  const { slug } = await params;
  const [i, { total, contratos }] = await Promise.all([api.institucion(slug), api.contratos({ institucion: slug, limite: 10 })]);
  const primero = i.proveedores[0];
  return (
    <>
      <Encabezado titulo={i.nombre}>
        <p>
          Adjudicó {colones(i.total)} en SICOP desde 2023. Su mayor proveedor es {primero.nombre}, con {porcentaje(primero.monto, i.total)} del monto.
        </p>
      </Encabezado>
      <Seccion titulo="Por año">
        <Cifras datos={i.anios.map((a) => ({ valor: colones(a.monto), texto: a.anio }))} />
      </Seccion>
      <div className="ancho grid gap-12 lg:grid-cols-2">
        <section>
          <h2 className="mb-6 text-2xl font-bold">Principales proveedores</h2>
          <Barras datos={i.proveedores.map((p) => ({ clave: p.nombre, ...p }))} />
        </section>
        <section>
          <h2 className="mb-6 text-2xl font-bold">Cómo contrata</h2>
          <Barras
            datos={i.tipos.map((t) => ({ clave: t.nombre, ...t }))}
          />
        </section>
      </div>
      <Seccion titulo={total > contratos.length ? `Sus ${contratos.length} contratos más grandes, de ${total}` : "Todos sus contratos"}>
        <TablaContratos contratos={contratos} institucion={false} />
        <Fuente href="https://www.sicop.go.cr/">SICOP, datos abiertos del Observatorio de Compra Pública</Fuente>
      </Seccion>
    </>
  );
}
