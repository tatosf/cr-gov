import type { Metadata } from "next";
import Link from "next/link";
import { Columnas } from "@/components/graficos";
import { TablaContratos } from "@/components/TablaContratos";
import { Barras, Cifras, Encabezado, Fuente, Nota, Seccion } from "@/components/ui";
import { api } from "@/lib/api";
import { colones, fecha, numero } from "@/lib/formato";
import { porAnio } from "@/lib/nombres";

export const metadata: Metadata = {
  title: "Contrataciones públicas",
  description: "Contratos del Estado adjudicados en SICOP desde 2023.",
};

export default async function Contrataciones() {
  const [compras, { contratos }] = await Promise.all([api.compras(), api.contratos({ limite: 500 })]);
  const anios = porAnio(compras.meses);
  const total = anios.reduce((s, a) => s + a.monto, 0);
  return (
    <>
      <Encabezado titulo="Contrataciones públicas">
        <p>
          {colones(total)} adjudicados en SICOP desde 2023 por {compras.instituciones.length} instituciones a {numero(compras.total_proveedores)} proveedores. Datos
          hasta el {fecha(compras.ultima_adjudicacion)}.
        </p>
      </Encabezado>

      <Seccion titulo="Monto adjudicado por mes">
        <Cifras datos={anios.map((a) => ({ valor: colones(a.monto), texto: a.anio }))} />
        <div className="mt-10">
          <Columnas meses={compras.meses} />
        </div>
        <Nota>
          Es el monto adjudicado en firme, no lo pagado. En las compras “según demanda” la institución adjudica precios por unidad, así
          que el gasto final puede ser distinto. La fuente no publica adjudicaciones de enero desde 2024 y trae solo una en enero de 2023, por lo
          que los totales anuales están incompletos.
        </Nota>
      </Seccion>

      <div className="ancho grid gap-12 lg:grid-cols-2">
        <section>
          <h2 className="mb-6 text-2xl font-bold">Instituciones con mayor monto</h2>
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
          <h2 className="mb-6 text-2xl font-bold">Proveedores con mayor monto</h2>
          <Barras datos={compras.proveedores.slice(0, 12).map((p) => ({ clave: p.nombre, monto: p.monto, nombre: p.nombre }))} />
        </section>
      </div>

      <Seccion titulo="Contratos: los 500 de mayor monto" id="contratos">
        <p className="mb-5">
          <a href="/descargas/contratos.csv" download className="enlace">
            Descargar todos los contratos (CSV)
          </a>
        </p>
        <TablaContratos contratos={contratos} filtro />
        <Fuente href="https://www.sicop.go.cr/">SICOP, datos abiertos del Observatorio de Compra Pública (Ministerio de Hacienda)</Fuente>
      </Seccion>

      <Seccion titulo="Todas las instituciones">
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
