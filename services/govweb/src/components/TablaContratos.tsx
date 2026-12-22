"use client";

import Link from "next/link";
import { useState } from "react";
import type { Contrato } from "@cr-gov/api-client";
import { colones, fecha, normal } from "@/lib/formato";

export function TablaContratos({ contratos, filtro = false, institucion = true }: { contratos: Contrato[]; filtro?: boolean; institucion?: boolean }) {
  const [q, setQ] = useState("");
  const [anio, setAnio] = useState("");
  const [limite, setLimite] = useState(20);
  const anios = [...new Set(contratos.map((c) => c.fecha.slice(0, 4)))].sort().reverse();
  const palabras = normal(q).split(/\s+/).filter(Boolean);
  const visibles = contratos.filter(
    (c) => (!anio || c.fecha.startsWith(anio)) && palabras.every((p) => normal(`${c.proveedor} ${c.institucion} ${c.descripcion} ${c.procedimiento}`).includes(p)),
  );
  return (
    <div>
      {filtro && (
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <input
            type="search"
            aria-label="Filtrar contratos"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Proveedor, institución o tema"
            className="h-11 min-w-0 flex-1 basis-64 border border-gris px-3"
          />
          <select aria-label="Año" value={anio} onChange={(e) => setAnio(e.target.value)} className="h-11 border border-gris bg-white px-3">
            <option value="">Todos los años</option>
            {anios.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
          <span aria-live="polite" className="text-sm text-gris">
            {visibles.length} de {contratos.length}
          </span>
        </div>
      )}
      <ul className="border-t border-tinta">
        {visibles.slice(0, limite).map((c) => (
          <li key={c.procedimiento + c.proveedor} className="grid gap-x-8 gap-y-1 border-b border-linea py-4 md:grid-cols-[1fr_auto]">
            <div className="min-w-0">
              <p className="font-semibold">{c.proveedor || "Proveedor sin nombre en la fuente"}</p>
              <p className="mt-0.5 break-words">{c.descripcion}</p>
              <p className="mt-1 text-sm text-gris">
                {institucion && (
                  <>
                    <Link href={`/contrataciones/${c.slug}`} className="enlace">
                      {c.institucion}
                    </Link>
                    {" · "}
                  </>
                )}
                {c.tipo} · {fecha(c.fecha, true)} · {c.procedimiento}
              </p>
            </div>
            <p className="cifra text-lg font-bold md:text-right">{colones(c.monto)}</p>
          </li>
        ))}
      </ul>
      {!visibles.length && <p className="py-6 text-gris">Ningún contrato coincide con el filtro.</p>}
      {visibles.length > limite && (
        <button type="button" onClick={() => setLimite(limite + 40)} className="mt-5 h-11 cursor-pointer border border-tinta px-5 font-semibold hover:bg-hielo">
          Mostrar más
        </button>
      )}
    </div>
  );
}
