import type { Metadata } from "next";
import Link from "next/link";
import { FuenteActas } from "@/components/FuenteActas";
import { ListaVotaciones } from "@/components/ListaVotaciones";
import { Cifras, Encabezado, Fuente, Nota, Seccion } from "@/components/ui";
import { api } from "@/lib/api";
import { fecha, numero } from "@/lib/formato";
import { partido, personas } from "@/lib/nombres";
import { ASISTENCIA, nombreSesion, resumir, sesionesDe } from "@/lib/votos";

export const dynamicParams = false;

type Props = { params: Promise<{ slug: string }> };

const buscar = async (slug: string) => (await api.asamblea()).diputados.find((d) => d.slug === slug)!;

export async function generateStaticParams() {
  return (await api.asamblea()).diputados.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = await buscar((await params).slug);
  return { title: d.nombre, description: `Asistencia y votos de ${d.nombre}, diputación de ${partido(d.partido).nombre} por ${d.provincia}, 2026-2030.` };
}

export default async function PaginaDiputado({ params }: Props) {
  const d = await buscar((await params).slug);
  const [{ diputados }, v] = await Promise.all([api.asamblea(), api.votaciones()]);
  const r = resumir(v, d.slug, d.activo);
  const i = v.diputados.indexOf(d.slug);
  const meses = Object.entries(Object.groupBy(sesionesDe(v.sesiones, i, d.activo), (s) => s.fecha.slice(0, 7)));
  return (
    <>
      <Encabezado titulo={d.nombre}>
        <p>
          {partido(d.partido).nombre} · {d.provincia}
          {d.profesion && ` · ${d.profesion}`}
          {!d.activo && " · Ya no figura en la lista de diputaciones de la Asamblea"}
        </p>
        <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-base">
          <Link href="/asamblea" className="underline underline-offset-3">
            Ver toda la Asamblea
          </Link>
          {d.correo && (
            <a href={`mailto:${d.correo}`} className="break-all underline underline-offset-3">
              {d.correo}
            </a>
          )}
        </p>
      </Encabezado>
      <div className="ancho pt-10">
        <Cifras
          datos={[
            { valor: `${r.presente} de ${r.sesiones}`, texto: "sesiones con asistencia" },
            { valor: numero(r.favor), texto: "votos a favor" },
            { valor: numero(r.contra), texto: "votos en contra" },
            { valor: numero(r.noVoto + r.noAparece), texto: "votaciones sin su voto" },
          ]}
        />
      </div>
      <Seccion titulo="Asistencia por fecha">
        <dl className="border-t border-tinta">
          {meses.map(([mes, sesiones]) => (
            <div key={mes} className="grid gap-x-8 gap-y-2 border-b border-linea py-4 md:grid-cols-[14rem_1fr]">
              <dt>
                <span className="font-semibold">{fecha(mes)}</span>
                <span className="block text-sm text-gris">
                  {sesiones!.filter((s) => s.asistencia[i] !== "A").length} de {sesiones!.length} sesiones
                </span>
              </dt>
              <dd>
                <ul className="flex flex-wrap gap-1.5">
                  {sesiones!.toReversed().map((s) => {
                    const texto = `${fecha(s.fecha)}, ${nombreSesion(s).toLowerCase()}: ${ASISTENCIA[s.asistencia[i]]}`;
                    const falta = s.asistencia[i] === "A";
                    return (
                      <li
                        key={s.id}
                        title={texto}
                        className={`cifra grid h-9 min-w-9 place-items-center border px-1 text-sm ${falta ? "border-dashed border-gris text-gris" : "border-azul bg-azul text-white"}`}
                      >
                        <span aria-hidden>
                          {Number(s.fecha.slice(8))}
                          {s.asistencia[i] === "V" && "*"}
                        </span>
                        <span className="sr-only">{texto}</span>
                      </li>
                    );
                  })}
                </ul>
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-sm">
          <span>
            <i aria-hidden className="mr-2 inline-block size-3 bg-azul" />
            Presente
          </span>
          <span>
            <i aria-hidden className="mr-2 inline-block size-3 border border-dashed border-gris" />
            No figura en la lista de presentes
          </span>
          {meses.some(([, ss]) => ss!.some((s) => s.asistencia[i] === "V")) && <span>* Votó, pero no figura en la lista de presentes</span>}
        </p>
        <Nota>Cada número es el día de una sesión; hay días con dos. El acta no dice por qué falta alguien: puede ser un permiso, una incapacidad, una gira oficial u otro motivo.</Nota>
        <FuenteActas csv="asistencia" />
      </Seccion>
      <Seccion titulo="Votaciones" intro={<p>Abra una votación para ver cómo votaron las demás diputaciones.</p>}>
        <ListaVotaciones personas={personas(diputados)} diputado={d.slug} />
        <FuenteActas csv="votaciones" />
      </Seccion>
      <Seccion titulo="Intervenciones en el Plenario" intro={<p>Transcripciones oficiales de sus intervenciones, en Word.</p>}>
        {d.intervenciones.length ? (
          <ul className="flex flex-wrap gap-3">
            {d.intervenciones.map((x) => (
              <li key={x.url}>
                <a href={x.url} className="flex h-11 items-center border border-linea px-4 hover:border-tinta">
                  {x.mes ? fecha(x.mes) : "Sin fecha"}
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p>La Asamblea no ha publicado transcripciones de esta diputación.</p>
        )}
        <Fuente href="https://www.asamblea.go.cr/Diputados/SitePages/Diputados_Fraccion_2026-2030.aspx">Asamblea Legislativa</Fuente>
      </Seccion>
    </>
  );
}
