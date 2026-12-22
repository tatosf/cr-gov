import type { Metadata } from "next";
import { ListaFuentes } from "@/components/ListaFuentes";
import { Encabezado, Seccion } from "@/components/ui";
import { api } from "@/lib/api";

export const metadata: Metadata = {
  title: "Datos y metodología",
  description: "De dónde sale cada cifra, cuándo se actualizó y cómo descargarla.",
};

const FALTA = [
  ["Motivo de las ausencias en el Plenario", "Las actas solo dan la lista de presentes."],
  ["Asistencia y votos en comisiones", "Las actas de comisión no se han incorporado."],
  ["Gasto mensual del Gobierno", "El sitio de Hacienda bloquea las consultas automáticas."],
  ["Presupuesto de la CCSS, el ICE y municipalidades", "La Contraloría lo muestra en un sistema interactivo sin descarga directa."],
  ["Contratos de enero", "Los archivos de SICOP vienen vacíos ese mes desde 2024."],
];

export default async function Datos() {
  const estado = await api.fuentes();
  return (
    <>
      <Encabezado titulo="Datos y metodología">
        <p>Un programa consulta las fuentes cada lunes y jueves. Si una falla, el sitio conserva el último dato bueno y aquí se ve cuál es.</p>
        <p className="mt-3">
          <a href="/arquitectura" className="underline underline-offset-3">
            Ver cómo funciona por dentro
          </a>
        </p>
      </Encabezado>
      <Seccion titulo="Fuentes y descargas">
        <ListaFuentes estado={estado} />
        <p className="mt-5">
          Para abrir en Excel:{" "}
          <a href="/descargas/contratos.csv" download className="enlace">
            todos los contratos (CSV)
          </a>
          ,{" "}
          <a href="/descargas/instituciones.csv" download className="enlace">
            compras por institución y año (CSV)
          </a>
          ,{" "}
          <a href="/descargas/votaciones.csv" download className="enlace">
            votaciones del Plenario (CSV)
          </a>{" "}
          y{" "}
          <a href="/descargas/asistencia.csv" download className="enlace">
            asistencia al Plenario (CSV)
          </a>
          .
        </p>
      </Seccion>
      <Seccion titulo="Datos no disponibles">
        <dl className="border-t border-tinta">
          {FALTA.map(([que, por]) => (
            <div key={que} className="grid gap-x-8 border-b border-linea py-4 md:grid-cols-[20rem_1fr]">
              <dt className="font-semibold">{que}</dt>
              <dd className="text-gris">{por}</dd>
            </div>
          ))}
        </dl>
      </Seccion>
      <Seccion titulo="Método de lectura de las actas del Plenario">
        <div className="max-w-2xl space-y-4">
          <p>
            De cada acta se toman la lista de presentes y las listas “A Favor”, “En Contra” y “No-Votación” de cada votación. Si la cantidad de nombres no coincide con el total que indica la lista, el acta no se publica.
          </p>
          <p>
            Las actas tienen erratas, y el sitio las señala: cuando el acta no da los nombres de quienes no votaron, cuando el conteo anunciado no coincide con la lista y cuando alguien votó sin figurar entre los presentes.
          </p>
        </div>
      </Seccion>
      <Seccion titulo="Método de cálculo de las contrataciones">
        <div className="max-w-2xl space-y-4">
          <p>Se suman las líneas adjudicadas en firme, en colones, según la fecha de firmeza. Un contrato es un procedimiento adjudicado a un proveedor.</p>
          <p>Las líneas repetidas entre archivos se cuentan una vez. La serie empieza en 2023 porque antes de ese año a la fuente le faltan meses completos.</p>
          <p>
            Si encuentra un error,{" "}
            <a href="https://github.com/tatosf/cr-gov/issues" className="enlace">
              repórtelo en GitHub
            </a>
            .
          </p>
        </div>
      </Seccion>
    </>
  );
}
