import type { Metadata } from "next";
import Link from "next/link";
import { FuenteActas } from "@/components/FuenteActas";
import { TablaDiputados } from "@/components/TablaDiputados";
import { Encabezado, Fuente, Nota, Seccion } from "@/components/ui";
import { api } from "@/lib/api";
import { fecha, numero } from "@/lib/formato";
import { partido } from "@/lib/nombres";
import { resumir } from "@/lib/votos";

export const metadata: Metadata = {
  title: "Asamblea Legislativa 2026-2030",
  description: "Asistencia y votos de las 57 diputaciones, las leyes aprobadas en este periodo y los vetos del Ejecutivo desde 2022.",
};

export default async function PaginaAsamblea() {
  const [asamblea, v] = await Promise.all([api.asamblea(), api.votaciones()]);
  return (
    <>
      <Encabezado titulo="Asamblea Legislativa 2026-2030">
        <p>
          {asamblea.diputados.filter((d) => d.activo).length} diputaciones{" · "}
          <Link href="/asamblea/votaciones" className="underline underline-offset-3">
            {numero(v.votaciones.length)} votaciones
          </Link>
          {" · "}
          <Link href="/asamblea/asistencia" className="underline underline-offset-3">
            asistencia a {v.sesiones.length} sesiones
          </Link>
          {" · "}
          <a href="#leyes" className="underline underline-offset-3">
            {asamblea.leyes.length} leyes en este periodo
          </a>
          {" · "}
          <a href="#vetos" className="underline underline-offset-3">
            {asamblea.vetos.length} vetos desde mayo de 2022
          </a>
        </p>
      </Encabezado>

      <Seccion titulo="Asistencia y votos por diputación" intro={<p>Sesiones del Plenario del {fecha(v.sesiones.at(-1)!.fecha)} al {fecha(v.sesiones[0].fecha)}. Toque un nombre para ver cada fecha y cada voto.</p>}>
        <TablaDiputados
          filas={asamblea.diputados.map((d) => ({
            slug: d.slug,
            nombre: d.nombre,
            partido: partido(d.partido).nombre,
            color: partido(d.partido).color,
            provincia: d.provincia,
            ...resumir(v, d.slug, d.activo),
          }))}
        />
        <Nota>
          Los datos salen de las listas de cada acta, que no indica el motivo de una ausencia: puede ser un permiso, una incapacidad, una gira oficial u otro. “No votó” y “No aparece en la votación” son dos listas distintas del acta.
        </Nota>
        <FuenteActas csv="votaciones" />
      </Seccion>

      <Seccion titulo="Leyes de este periodo" id="leyes" intro={<p>Resúmenes redactados por la Asamblea Legislativa.</p>}>
        <ol className="border-t border-tinta">
          {asamblea.leyes.map((l) => (
            <li key={l.numero} className="grid gap-x-8 gap-y-1 border-b border-linea py-4 md:grid-cols-[8rem_1fr]">
              <p className="cifra font-bold">Ley {numero(l.numero)}</p>
              <details className="max-w-3xl">
                <summary className="cursor-pointer font-semibold">{l.titulo}</summary>
                <p className="mt-2">{l.resumen || "La Asamblea no publicó un resumen."}</p>
                <p className="mt-2 text-sm text-gris">{l.vigencia}</p>
              </details>
            </li>
          ))}
        </ol>
        <Fuente href="https://www.asamblea.go.cr/">Asamblea Legislativa</Fuente>
      </Seccion>

      <Seccion titulo="Vetos del Ejecutivo desde mayo de 2022" id="vetos">
        <ul className="border-t border-tinta">
          {asamblea.vetos.map((v) => (
            <li key={v.url} className="grid gap-x-8 border-b border-linea py-3 md:grid-cols-[12rem_1fr]">
              <span className="text-gris">{v.fecha ? fecha(v.fecha) : `Subido el ${fecha(v.subido)}`}</span>
              <a href={v.url} className="enlace">
                {v.tema ? `${v.tema} (expediente ${v.expediente})` : `Expediente ${v.expediente}`}
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-gris">Son los vetos que la Asamblea ha subido a su sitio; puede haber otros. “Subido el” aparece cuando el archivo no indica la fecha del veto.</p>
      </Seccion>
    </>
  );
}
