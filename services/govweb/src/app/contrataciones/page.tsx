import type { Metadata } from "next";
import Link from "next/link";
import { Columnas } from "@/components/graficos";
import { TablaContratos } from "@/components/TablaContratos";
import { Barras, Cifras, Encabezado, Fuente, Nota, Seccion } from "@/components/ui";
import { api } from "@/lib/api";
import { colones, fecha, numero, porcentaje } from "@/lib/formato";
import { porAnio } from "@/lib/nombres";

export const metadata: Metadata = {
  title: "Contrataciones públicas",
  description: "Quién compra, a quién y por cuánto: contratos del Estado adjudicados en SICOP desde 2023.",
};

export default async function Contrataciones() {
  const [compras, { contratos }] = await Promise.all([api.compras(), api.contratos({ limite: 500 })]);
  const anios = porAnio(compras.meses);
  const total = anios.reduce((s, a) => s + a.monto, 0);
  const primera = compras.instituciones[0];
  return (
    <>
      <Encabezado titulo={`${primera.nombre} concentra ${porcentaje(primera.total, total)} de lo adjudicado desde 2023`}>
        <p>
          Son {colones(total)} en contratos de {compras.instituciones.length} instituciones con {numero(compras.total_proveedores)} proveedores. Datos
          hasta el {fecha(compras.ultima_adjudicacion)}.
        </p>
      </Encabezado>

      <Seccion titulo="Monto adjudicado por mes">
        <Cifras datos={anios.map((a) => ({ valor: colones(a.monto), texto: a.anio }))} />
        <div className="mt-10">
          <Columnas meses={compras.meses} />
        </div>
        <Nota>
          Cómo leerlo: es el monto adjudicado en firme, no lo pagado. En las compras “según demanda” la institución adjudica precios por unidad, así
          que el gasto final puede ser mucho mayor. La fuente no publica adjudicaciones de enero desde 2024 y trae solo una en enero de 2023, por lo
          que los totales anuales están incompletos.
        </Nota>
      </Seccion>

      <div className="ancho grid gap-12 lg:grid-cols-2">
        <section>
          <h2 className="mb-6 text-2xl font-bold">Quién más compra</h2>
          <Barras
            datos={compras.instituciones.slice(0, 12).map((i) => ({
              clave: i.slug,
              monto: i.total,
              nombre: (
                <Link href={`/contrataciones/${i.slug}`} className="enlace">
                  {i.nombre}
                </Link>
              ),
            }))}
          />
        </section>
        <section>
          <h2 className="mb-6 text-2xl font-bold">Quién más vende</h2>
          <Barras datos={compras.proveedores.slice(0, 12).map((p) => ({ clave: p.nombre, monto: p.monto, nombre: p.nombre }))} />
        </section>
      </div>

      <Seccion titulo="Los 500 contratos más grandes" id="contratos">
        <TablaContratos contratos={contratos} filtro />
        <Fuente href="https://www.sicop.go.cr/">SICOP, datos abiertos del Observatorio de Compra Pública (Ministerio de Hacienda)</Fuente>
      </Seccion>

      <Seccion titulo={`Las ${compras.instituciones.length} instituciones`}>
        <ul className="gap-x-10 sm:columns-2 lg:columns-3">
          {[...compras.instituciones]
            .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))
            .map((i) => (
              <li key={i.slug} className="break-inside-avoid py-1.5">
                <Link href={`/contrataciones/${i.slug}`} className="enlace">
                  {i.nombre}
                </Link>
              </li>
            ))}
        </ul>
      </Seccion>
    </>
  );
}
