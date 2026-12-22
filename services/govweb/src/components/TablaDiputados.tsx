"use client";

import Link from "next/link";
import { useState } from "react";
import { normal, numero } from "@/lib/formato";
import type { Resumen } from "@/lib/votos";

export interface Fila extends Resumen {
  slug: string;
  nombre: string;
  partido: string;
  color: string;
  provincia: string;
}

const COLUMNAS = [
  ["presente", "Sesiones con asistencia"],
  ["favor", "Votos a favor"],
  ["contra", "Votos en contra"],
  ["noVoto", "No votó"],
  ["noAparece", "No aparece en la votación"],
] as const;
type Orden = "nombre" | (typeof COLUMNAS)[number][0];

export function TablaDiputados({ filas }: { filas: Fila[] }) {
  const [q, setQ] = useState("");
  const [partido, setPartido] = useState("");
  const [orden, setOrden] = useState<Orden>("nombre");
  const [baja, setBaja] = useState(false);
  const partidos = [...new Set(filas.map((f) => f.partido))].sort();
  const visibles = filas
    .filter((f) => (!partido || f.partido === partido) && normal(`${f.nombre} ${f.provincia}`).includes(normal(q.trim())))
    .sort((a, b) => (orden === "nombre" ? a.nombre.localeCompare(b.nombre, "es") : a[orden] - b[orden]) * (baja ? -1 : 1));

  const cabecera = (clave: Orden, texto: string, clase: string) => (
    <th key={clave} scope="col" aria-sort={orden === clave ? (baja ? "descending" : "ascending") : undefined} className={`py-2 align-bottom ${clase}`}>
      <button
        type="button"
        className="relative cursor-pointer text-inherit font-semibold underline-offset-3 hover:underline"
        onClick={() => {
          setBaja(orden === clave ? !baja : clave !== "nombre");
          setOrden(clave);
        }}
      >
        {texto}
        <span aria-hidden className="absolute -right-3 bottom-0">{orden === clave ? (baja ? "↓" : "↑") : ""}</span>
      </button>
    </th>
  );

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input
          type="search"
          aria-label="Buscar diputación"
          placeholder="Nombre o provincia"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="h-11 min-w-0 flex-1 basis-56 border border-gris px-3"
        />
        <select aria-label="Fracción" value={partido} onChange={(e) => setPartido(e.target.value)} className="h-11 max-w-full border border-gris bg-white px-3">
          <option value="">Todas las fracciones</option>
          {partidos.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
        <span aria-live="polite" className="text-sm text-gris">
          {visibles.length} de {filas.length}
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[58rem] text-left text-sm">
          <thead>
            <tr className="border-b border-tinta">
              {cabecera("nombre", "Diputación", "sticky left-0 bg-white pr-4")}
              <th scope="col" className="py-2 pr-4 align-bottom font-semibold">Fracción</th>
              <th scope="col" className="py-2 pr-4 align-bottom font-semibold">Provincia</th>
              {COLUMNAS.map(([clave, texto]) => cabecera(clave, texto, "w-28 pl-4 text-right [&>button]:text-right"))}
            </tr>
          </thead>
          <tbody>
            {visibles.map((f) => (
              <tr key={f.slug} className="border-b border-linea">
                <th scope="row" className="sticky left-0 max-w-44 bg-white py-2.5 pr-4 text-base font-semibold sm:max-w-none">
                  <Link href={`/asamblea/${f.slug}`} className="enlace">
                    {f.nombre}
                  </Link>
                </th>
                <td className="py-2.5 pr-4 whitespace-nowrap">
                  <i aria-hidden className="mr-2 inline-block size-2.5 rounded-full" style={{ background: f.color }} />
                  {f.partido}
                </td>
                <td className="py-2.5 pr-4 whitespace-nowrap">{f.provincia}</td>
                <td className="py-2.5 pl-4 text-right whitespace-nowrap">
                  {f.presente} de {f.sesiones}
                </td>
                {COLUMNAS.slice(1).map(([clave]) => (
                  <td key={clave} className="py-2.5 pl-4 text-right">
                    {numero(f[clave])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!visibles.length && <p className="py-6 text-gris">Ninguna diputación coincide con el filtro.</p>}
    </div>
  );
}
