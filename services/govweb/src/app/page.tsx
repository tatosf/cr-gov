import Link from "next/link";
import { Franja } from "@/components/Franja";
import { Columnas, Linea } from "@/components/graficos";
import { Fuente, Seccion } from "@/components/ui";
import { api } from "@/lib/api";
import { colones, fecha, numero } from "@/lib/formato";
import { partido, porAnio, porPartido, sumar } from "@/lib/nombres";

export default async function Inicio() {
  const [asamblea, compras, { indicadores }, presupuesto] = await Promise.all([api.asamblea(), api.compras(), api.economia(), api.presupuesto()]);
  const total = sumar(presupuesto, "aprobado");
  const deuda = presupuesto.instituciones.find((i) => i.codigo === "230")!;
  const parte = (n: number) => numero((n / total) * 100);
  const pico = compras.meses.reduce((a, b) => (b.monto > a.monto ? b : a));
  const [mayor] = (await api.contratos({ mes: pico.mes, limite: 1 })).contratos;
  const anios = porAnio(compras.meses);
  const actual = anios.at(-1)!;
  const bancadas = porPartido(asamblea.diputados);

  return (
    <>
      <section className="bg-azul text-white">
        <div className="ancho pt-10 pb-12 md:pt-14">
          <h1 className="max-w-4xl text-4xl leading-[1.03] font-extrabold md:text-6xl">
            De cada ₡100 del presupuesto {presupuesto.anio}, ₡{parte(deuda.aprobado)} son para pagar deuda
          </h1>
          <p className="mt-4 mb-8 max-w-2xl text-lg text-white/85">
            El Gobierno Central tiene {colones(total)} aprobados. De esa plata, ₡{parte(presupuesto.deuda)} de cada ₡100
            también vienen de deuda nueva.
          </p>
          <Franja presupuesto={presupuesto} />
          <p className="mt-4 text-sm text-white/75">
            No incluye el presupuesto propio de la CCSS, el ICE, los bancos ni las municipalidades.{" "}
            <Link href="/presupuesto" className="font-semibold text-white underline underline-offset-3">
              Ver el presupuesto completo
            </Link>
          </p>
        </div>
      </section>

      <Seccion
        titulo={`En ${actual.anio}, el Estado adjudicó ${colones(actual.monto)} por medio de SICOP`}
        intro={
          <p>
            El mes más alto fue {fecha(pico.mes)}. El contrato más grande de ese mes: {mayor.proveedor}, por {colones(mayor.monto)}, adjudicado por{" "}
            {mayor.institucion}.
          </p>
        }
      >
        <Columnas meses={compras.meses} />
        <p className="mt-4 text-sm text-gris">
          Barra gris: la fuente no publica datos de ese mes.{" "}
          <Link href="/contrataciones" className="enlace">
            Ver quién compra y a quién
          </Link>
        </p>
      </Seccion>

      <div className="bg-hielo">
        <div className="ancho grid gap-12 py-10 md:py-14 lg:grid-cols-2">
          <section>
            <h2 className="text-2xl leading-tight font-bold md:text-3xl">
              {partido(bancadas[0].sigla).nombre} tiene {bancadas[0].diputados.length} de {asamblea.diputados.length} diputaciones
            </h2>
            <ul className="mt-6 space-y-3">
              {bancadas.map((b) => (
                <li key={b.sigla}>
                  <span className="flex flex-wrap gap-1" aria-hidden>
                    {Array.from({ length: b.diputados.length }, (_, i) => (
                      <i key={i} className="size-4 rounded-full md:size-5" style={{ background: partido(b.sigla).color }} />
                    ))}
                  </span>
                  <span className="mt-1 block">
                    {partido(b.sigla).nombre}: <b>{b.diputados.length}</b>
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-6">
              <Link href="/asamblea" className="enlace">
                Ver a las {asamblea.diputados.length} personas diputadas
              </Link>
            </p>
          </section>
          <section>
            <h2 className="text-2xl leading-tight font-bold md:text-3xl">Las leyes más recientes</h2>
            <ol className="mt-6 border-t border-tinta">
              {asamblea.leyes.slice(0, 4).map((l) => (
                <li key={l.numero} className="border-b border-linea py-4">
                  <p className="line-clamp-3">{l.resumen || l.titulo}</p>
                  <p className="mt-1 text-sm text-gris">
                    Ley {numero(l.numero)}. {l.vigencia}
                  </p>
                </li>
              ))}
            </ol>
            <p className="mt-6">
              <Link href="/asamblea#leyes" className="enlace">
                Ver las {asamblea.leyes.length} leyes de este periodo
              </Link>
            </p>
          </section>
        </div>
      </div>

      <Seccion titulo="Cómo le ha ido al país" intro={<p>Las líneas verticales marcan el año en que asumió cada gobierno.</p>}>
        <div className="grid gap-10 md:grid-cols-3">
          <Linea titulo="Pobreza" nota="% de la población" serie={indicadores.pobreza} />
          <Linea titulo="Homicidios" nota="por cada 100.000 habitantes" serie={indicadores.homicidios} unidad="" />
          <Linea titulo="Crecimiento" nota="% anual del PIB" serie={indicadores.crecimiento} />
        </div>
        <Fuente href="https://data.worldbank.org/country/costa-rica">Banco Mundial</Fuente>
        <p className="mt-2">
          <Link href="/economia" className="enlace">
            Ver todos los indicadores
          </Link>
        </p>
      </Seccion>
    </>
  );
}
