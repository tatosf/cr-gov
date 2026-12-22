import type { Metadata } from "next";
import { Encabezado, Seccion } from "@/components/ui";
import { api } from "@/lib/api";
import { dia, fecha } from "@/lib/formato";

export const metadata: Metadata = {
  title: "Datos y metodología",
  description: "De dónde sale cada cifra, cuándo se actualizó y cómo descargarla.",
};

const FUENTES = [
  { clave: "compras", nombre: "Contrataciones", origen: "SICOP, Observatorio de Compra Pública", url: "https://www.sicop.go.cr/" },
  { clave: "asamblea", nombre: "Diputaciones, leyes y vetos", origen: "Asamblea Legislativa", url: "https://www.asamblea.go.cr/" },
  { clave: "gabinete", nombre: "Gabinete", origen: "Wikipedia, con referencias a La Gaceta", url: "https://es.wikipedia.org/wiki/Anexo:Gabinete_de_Laura_Fern%C3%A1ndez_Delgado" },
  { clave: "economia", nombre: "Indicadores anuales", origen: "Banco Mundial", url: "https://data.worldbank.org/country/costa-rica" },
  { clave: "tipo-cambio", nombre: "Tipo de cambio", origen: "Ministerio de Hacienda", url: "https://api.hacienda.go.cr/indicadores/tc" },
  { clave: "presupuesto", nombre: "Presupuesto", origen: "Ley de presupuesto, Asamblea Legislativa", url: "https://www.asamblea.go.cr/" },
];

const FALTA = [
  ["Asistencia de diputaciones", "La Asamblea dejó de publicarla como datos en 2019."],
  ["Votaciones del Plenario", "Se publican algunas, como PDF escaneados."],
  ["Gasto mensual del Gobierno", "Hacienda lo publica en un sitio que bloquea las consultas automáticas."],
  ["Presupuesto de la CCSS, el ICE y municipalidades", "La Contraloría lo muestra en un sistema interactivo sin descarga directa."],
  ["Contratos de enero", "Los archivos de SICOP vienen vacíos ese mes desde 2024."],
];

export default async function Datos() {
  const estado = await api.fuentes();
  return (
    <>
      <Encabezado titulo="De dónde sale cada cifra">
        <p>Un programa consulta las fuentes cada lunes y jueves. Si una falla, el sitio conserva el último dato bueno y aquí se ve cuál es.</p>
        <p className="mt-3">
          <a href="/arquitectura" className="underline underline-offset-3">
            Ver cómo funciona por dentro
          </a>
        </p>
      </Encabezado>
      <Seccion titulo="Fuentes y descargas">
        <ul className="border-t border-tinta">
          {FUENTES.map((f) => {
            const e = estado.find((x) => x.clave === f.clave);
            return (
              <li key={f.clave} className="grid gap-x-8 gap-y-1 border-b border-linea py-4 md:grid-cols-[1fr_16rem_8rem]">
                <div>
                  <p className="font-semibold">{f.nombre}</p>
                  <a href={f.url} className="enlace text-sm">
                    {f.origen}
                  </a>
                </div>
                <p className="text-sm">
                  {e?.actualizado ? `Actualizado el ${fecha(dia(e.actualizado))}` : "Sin actualizar"}
                  {e?.error && <span className="block font-semibold text-rojo">Falló la última consulta</span>}
                </p>
                <a href={`/descargas/${f.clave === "tipo-cambio" ? "economia" : f.clave}.json`} download className="enlace text-sm md:text-right">
                  Descargar JSON
                </a>
              </li>
            );
          })}
        </ul>
        <p className="mt-5">
          Para abrir en Excel:{" "}
          <a href="/descargas/contratos.csv" download className="enlace">
            500 contratos más grandes (CSV)
          </a>{" "}
          y{" "}
          <a href="/descargas/instituciones.csv" download className="enlace">
            compras por institución y año (CSV)
          </a>
          .
        </p>
      </Seccion>
      <Seccion titulo="Lo que falta porque no es público o no es legible">
        <dl className="border-t border-tinta">
          {FALTA.map(([que, por]) => (
            <div key={que} className="grid gap-x-8 border-b border-linea py-4 md:grid-cols-[20rem_1fr]">
              <dt className="font-semibold">{que}</dt>
              <dd className="text-gris">{por}</dd>
            </div>
          ))}
        </dl>
      </Seccion>
      <Seccion titulo="Cómo se calculan las contrataciones">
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
