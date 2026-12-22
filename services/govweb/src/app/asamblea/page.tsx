import type { Metadata } from "next";
import Link from "next/link";
import { Encabezado, Fuente, Nota, Seccion } from "@/components/ui";
import { api } from "@/lib/api";
import { fecha, numero } from "@/lib/formato";
import { partido, porPartido } from "@/lib/nombres";

export const metadata: Metadata = {
  title: "Asamblea Legislativa 2026-2030",
  description: "Las 57 diputaciones, las leyes aprobadas en este periodo y los vetos del Ejecutivo desde 2022.",
};

export default async function PaginaAsamblea() {
  const asamblea = await api.asamblea();
  return (
    <>
      <Encabezado titulo={`${asamblea.diputados.length} personas hacen las leyes hasta 2030`}>
        <p>
          <a href="#leyes" className="underline underline-offset-3">
            {asamblea.leyes.length} leyes en este periodo
          </a>
          {" · "}
          <a href="#vetos" className="underline underline-offset-3">
            {asamblea.vetos.length} vetos desde mayo de 2022
          </a>
        </p>
      </Encabezado>

      {porPartido(asamblea.diputados).map(({ sigla, diputados }) => (
        <section key={sigla} className="ancho pt-10">
          <h2 className="flex items-center gap-3 text-2xl font-bold">
            <i aria-hidden className="size-5 rounded-full" style={{ background: partido(sigla).color }} />
            {partido(sigla).nombre} ({diputados.length})
          </h2>
          <ul className="mt-5 grid grid-cols-2 gap-x-5 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {diputados.map((x) => (
              <li key={x.slug}>
                <Link href={`/asamblea/${x.slug}`} className="group block">
                  {/* eslint-disable-next-line @next/next/no-img-element -- static site, photos are already small */}
                  {x.tiene_foto && <img src={`/fotos/${x.slug}.webp`} alt="" loading="lazy" className="aspect-[4/5] w-full bg-hielo object-cover object-top" />}
                  <span className="mt-2 block leading-snug font-semibold group-hover:underline">{x.nombre}</span>
                  <span className="text-sm text-gris">{x.provincia}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <div className="ancho">
        <Nota>
          La asistencia y las votaciones de cada diputación no aparecen aquí porque la Asamblea no las publica en un formato que se pueda leer: el
          último registro de asistencia estructurado es de 2019 y las votaciones son PDF escaneados.
        </Nota>
      </div>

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
