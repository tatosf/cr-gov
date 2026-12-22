"use client";

import type { Votaciones } from "@cr-gov/api-client";
import Link from "next/link";
import { useState } from "react";
import { borrar, useMisVotos } from "@/lib/misvotos";
import { coincidencias, idVotacion } from "@/lib/votos";
import type { Persona } from "./Nombres";

/** How many of the visitor's votes match each deputy's. */
export function Coincidencias({ personas }: { personas: Persona[] }) {
  const mios = useMisVotos();
  const [datos, setDatos] = useState<Votaciones | null>(null);
  const [estado, setEstado] = useState<"cerrado" | "cargando" | "fallo">("cerrado");
  const n = Object.keys(mios).length;
  if (!n) return null;

  function abrir() {
    setEstado("cargando");
    fetch("/descargas/votaciones.json")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(setDatos)
      .catch(() => setEstado("fallo"));
  }

  const votos = new Map(datos?.votaciones.filter((v) => mios[idVotacion(v)]).map((v) => [idVotacion(v), v.votos]));
  const filas = datos
    ? personas
        .map((p) => ({ ...p, ...coincidencias(mios, votos, datos.diputados.indexOf(p.slug)) }))
        .sort((a, b) => b.iguales - a.iguales || a.total - b.total || a.nombre.localeCompare(b.nombre, "es"))
    : [];

  return (
    <section className="mt-6 bg-hielo p-5 md:p-7">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h3 className="text-xl font-bold">
          Usted ha votado en {n} {n === 1 ? "proyecto" : "proyectos"}
        </h3>
        <div className="flex gap-4">
          {!datos && (
            <button type="button" onClick={abrir} disabled={estado === "cargando"} className="h-11 cursor-pointer bg-azul px-5 font-semibold text-white hover:bg-azul-claro">
              {estado === "cargando" ? "Cargando…" : "Comparar con cada diputación"}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              borrar();
              setDatos(null);
              setEstado("cerrado");
            }}
            className="h-11 cursor-pointer underline underline-offset-3"
          >
            Borrar mis votos
          </button>
        </div>
      </div>
      {estado === "fallo" && <p className="mt-3">No se pudieron cargar las votaciones. Inténtelo de nuevo.</p>}
      {datos && (
        <ol className="mt-5 gap-x-10 sm:columns-2 lg:columns-3">
          {filas.map((f) => (
            <li key={f.slug} className="flex break-inside-avoid items-baseline justify-between gap-3 border-b border-linea py-1.5 text-sm">
              <span className="min-w-0">
                <i aria-hidden className="mr-2 inline-block size-2.5 rounded-full" style={{ background: f.color }} />
                <Link href={`/asamblea/${f.slug}`} className="hover:underline">
                  {f.nombre}
                </Link>
              </span>
              <span className="cifra shrink-0 font-semibold">
                {f.total ? `${f.iguales} de ${f.total}` : "Sin votos"}
              </span>
            </li>
          ))}
        </ol>
      )}
      <p className="mt-4 text-sm text-gris">
        “2 de 3” significa que votó igual que usted en 2 de los 3 proyectos en que las dos partes votaron a favor o en contra. Sus votos se guardan solo en este navegador.
      </p>
    </section>
  );
}
