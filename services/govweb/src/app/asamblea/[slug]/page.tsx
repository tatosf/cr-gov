import type { Metadata } from "next";
import Link from "next/link";
import { Encabezado, Fuente, Seccion } from "@/components/ui";
import { api } from "@/lib/api";
import { fecha } from "@/lib/formato";
import { partido } from "@/lib/nombres";

export const dynamicParams = false;

type Props = { params: Promise<{ slug: string }> };

const buscar = async (slug: string) => (await api.asamblea()).diputados.find((d) => d.slug === slug)!;

export async function generateStaticParams() {
  return (await api.asamblea()).diputados.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = await buscar((await params).slug);
  return { title: d.nombre, description: `${d.nombre}, diputación de ${partido(d.partido).nombre} por ${d.provincia}, 2026-2030.` };
}

export default async function PaginaDiputado({ params }: Props) {
  const d = await buscar((await params).slug);
  return (
    <>
      <Encabezado titulo={d.nombre}>
        <p>
          {partido(d.partido).nombre} · {d.provincia}
        </p>
      </Encabezado>
      <div className="ancho grid gap-10 pt-10 md:grid-cols-[15rem_1fr]">
        {/* eslint-disable-next-line @next/next/no-img-element -- sitio estático, la foto ya viene reducida */}
        {d.tiene_foto && <img src={`/fotos/${d.slug}.webp`} alt={`Fotografía de ${d.nombre}`} className="w-full max-w-60 bg-hielo" />}
        <div>
          <dl className="space-y-4">
            {d.profesion && (
              <div>
                <dt className="text-sm text-gris">Profesión</dt>
                <dd>{d.profesion}</dd>
              </div>
            )}
            {d.correo && (
              <div>
                <dt className="text-sm text-gris">Correo oficial</dt>
                <dd>
                  <a href={`mailto:${d.correo}`} className="enlace break-all">
                    {d.correo}
                  </a>
                </dd>
              </div>
            )}
          </dl>
          <p className="mt-6">
            <Link href="/asamblea" className="enlace">
              Ver toda la Asamblea
            </Link>
          </p>
        </div>
      </div>
      <Seccion titulo="Lo que ha dicho en el Plenario" intro={<p>Transcripciones oficiales de sus intervenciones, en Word.</p>}>
        {d.intervenciones.length ? (
          <ul className="flex flex-wrap gap-3">
            {d.intervenciones.map((i) => (
              <li key={i.url}>
                <a href={i.url} className="flex h-11 items-center border border-linea px-4 hover:border-tinta">
                  {i.mes ? fecha(i.mes) : "Sin fecha"}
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
