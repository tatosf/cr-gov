import Link from "next/link";
import { api } from "@/lib/api";
import { aDebate, personasEnOrden, semanas } from "@/lib/debates";
import { colones, fecha, numero, titulo } from "@/lib/formato";
import { rango } from "@/lib/semanas";
import { ASISTENCIA, nombreSesion } from "@/lib/votos";
import { Coincidencias } from "./Coincidencias";
import { FuenteActas } from "./FuenteActas";
import { Proyecto } from "./Proyecto";
import { TablaContratos } from "./TablaContratos";
import { Cifras, Fuente, Seccion } from "./ui";

/** What the State decided in one week. */
export async function VistaSemana({ inicio }: { inicio: string }) {
  const [todas, v, compras, asamblea, personas] = await Promise.all([semanas(), api.votaciones(), api.compras(), api.asamblea(), personasEnOrden()]);
  const k = todas.findIndex((s) => s.inicio === inicio);
  const s = todas[k];
  const vetos = asamblea.vetos.filter((x) => x.fecha && x.fecha >= s.inicio && x.fecha <= s.fin);
  const votaciones = s.debates.length + s.mociones.reduce((n, m) => n + m.votaciones.length, 0);
  // Thirteen weeks, with this one as centered as the ends allow.
  const desde = Math.max(0, Math.min(k - 6, todas.length - 13));
  const meses = [...Map.groupBy(todas.slice(desde, desde + 13).toReversed(), (x) => x.inicio.slice(0, 7))];
  const flecha = "flex h-11 items-center border border-white/50 px-4 font-semibold hover:bg-white hover:text-azul";
  const vecina = (x: (typeof todas)[number] | undefined, texto: string) =>
    x && (
      <Link href={`/semana/${x.inicio}`} className={flecha}>
        {texto}
      </Link>
    );

  return (
    <>
      <div className="bg-azul text-white">
        <div className="ancho py-9 md:py-12">
          <h1 className="text-4xl leading-[1.05] font-extrabold md:text-5xl">Decisiones del Estado, semana a semana</h1>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            {vecina(todas[k + 1], "← Anterior")}
            <p className="text-xl font-semibold md:text-2xl">{rango(s, fecha)}</p>
            {vecina(todas[k - 1], "Siguiente →")}
          </div>
          <nav aria-label="Semanas" className="mt-6 flex flex-wrap gap-x-5 gap-y-3">
            {meses.map(([mes, xs]) => (
              <div key={mes}>
                <p className="text-sm text-white/80">{fecha(mes, true)}</p>
                <ul className="mt-1 flex gap-1">
                  {xs.map((x) => (
                    <li key={x.inicio}>
                      <Link
                        href={`/semana/${x.inicio}`}
                        aria-label={`Semana del ${rango(x, fecha)}`}
                        aria-current={x === s ? "page" : undefined}
                        className={`cifra grid size-9 place-items-center text-sm ${x === s ? "bg-white font-bold text-azul" : "bg-white/15 hover:bg-white/30"}`}
                      >
                        {Number(x.inicio.slice(8))}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
      </div>

      <div className="ancho pt-10">
        <Cifras
          datos={[
            { valor: numero(s.debates.length), texto: "votaciones de proyectos de ley" },
            { valor: numero(votaciones - s.debates.length), texto: "votaciones de mociones y otros asuntos" },
            { valor: numero(s.sesiones.length), texto: "sesiones del Plenario" },
            s.compras ? { valor: colones(s.compras.monto), texto: `adjudicados en ${numero(s.compras.contratos)} contratos` } : { valor: "Sin datos", texto: `SICOP llega hasta el ${fecha(compras.ultima_adjudicacion)}` },
          ]}
        />
      </div>

      <Seccion titulo="Proyectos de ley votados" id="proyectos" intro={<p>Cada punto es una diputación.</p>}>
        {s.debates.length ? (
          <div className="space-y-5">
            {s.debates.map((x) => {
              const d = aDebate(x, v.expedientes);
              return <Proyecto key={d.id} debate={d} personas={personas} />;
            })}
          </div>
        ) : (
          <p>El Plenario no votó proyectos en primer ni segundo debate esta semana.</p>
        )}
        <Coincidencias personas={personas} />
        <p className="mt-5">
          <Link href="/vote" className="enlace font-semibold">
            Votar todos los proyectos desde mayo de 2026
          </Link>
        </p>
      </Seccion>

      {s.mociones.length > 0 && (
        <Seccion titulo="Mociones y otras votaciones">
          <ul className="border-t border-tinta">
            {s.mociones.map(({ expediente, votaciones: xs }) => {
              const hay = (r: string | null) => xs.filter((x) => x.resultado === r).length;
              const partes = [
                [hay("Aprobado"), "aprobada"],
                [hay("Rechazado"), "rechazada"],
                [hay(null), "sin resultado anunciado"],
              ].filter(([n]) => n);
              return (
                <li key={expediente} className="grid gap-x-8 gap-y-1 border-b border-linea py-4 md:grid-cols-[1fr_16rem]">
                  <div className="min-w-0">
                    {expediente ? (
                      <>
                        <Link href={`/asamblea/votaciones?expediente=${expediente}`} className="enlace font-semibold">
                          Expediente {expediente}
                        </Link>
                        {v.expedientes[expediente] && <p className="line-clamp-2">{titulo(v.expedientes[expediente])}</p>}
                      </>
                    ) : (
                      <>
                        <p className="font-semibold">Sin expediente</p>
                        <p className="line-clamp-3">{[...new Set(xs.map((x) => titulo(x.propuesta)))].join("; ")}</p>
                      </>
                    )}
                  </div>
                  <p className="cifra text-sm md:text-right">
                    {numero(xs.length)} {xs.length === 1 ? "votación" : "votaciones"}
                    <span className="block text-gris">{partes.map(([n, t]) => `${numero(n as number)} ${t}${n !== 1 && t !== "sin resultado anunciado" ? "s" : ""}`).join(", ")}</span>
                  </p>
                </li>
              );
            })}
          </ul>
        </Seccion>
      )}

      {s.sesiones.length > 0 && (
        <Seccion titulo="Asistencia al Plenario">
          <ul className="border-t border-tinta">
            {s.sesiones.map((x) => {
              const faltan = personas.filter((_, i) => x.asistencia[i] === "A");
              return (
                <li key={x.id} className="grid gap-x-8 gap-y-1 border-b border-linea py-4 md:grid-cols-[18rem_1fr]">
                  <p>
                    <span className="font-semibold">{fecha(x.fecha)}</span>
                    <span className="block text-sm text-gris">{nombreSesion(x)}</span>
                  </p>
                  <div>
                    <p className="cifra">
                      {personas.length - faltan.length} de {personas.length} diputaciones
                    </p>
                    {faltan.length > 0 && (
                      <p className="text-sm text-gris">
                        {ASISTENCIA.A}: {faltan.map((p) => p.nombre).join(", ")}.
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-sm text-gris">El acta no indica el motivo de una ausencia.</p>
          <FuenteActas csv="asistencia" />
        </Seccion>
      )}

      {s.compras && (
        <Seccion titulo="Contratos adjudicados" intro={<p>Los cinco de mayor monto de {numero(s.compras.contratos)} adjudicados en la semana.</p>}>
          <TablaContratos contratos={s.compras.mayores} />
          <p className="mt-4">
            <Link href="/contrataciones" className="enlace">
              Ver todas las contrataciones
            </Link>
          </p>
          <Fuente href="https://www.sicop.go.cr/">SICOP, Observatorio de Compra Pública</Fuente>
        </Seccion>
      )}

      {vetos.length > 0 && (
        <Seccion titulo="Vetos del Ejecutivo">
          <ul className="border-t border-tinta">
            {vetos.map((x) => (
              <li key={x.url} className="border-b border-linea py-3">
                <a href={x.url} className="enlace">
                  {x.tema ? `${x.tema} (expediente ${x.expediente})` : `Expediente ${x.expediente}`}
                </a>
                <span className="text-gris"> {fecha(x.fecha!)}</span>
              </li>
            ))}
          </ul>
        </Seccion>
      )}
    </>
  );
}
