"use client";

import type { Votaciones } from "@cr-gov/api-client";
import { useEffect, useMemo, useState } from "react";
import { fecha, normal, numero, titulo } from "@/lib/formato";
import { nombreSesion, VOTO } from "@/lib/votos";
import { Nombres, type Persona } from "./Nombres";

type Votacion = Votaciones["votaciones"][number];

const PASO = 30;
const contar = (votos: string, letra: string) => votos.split(letra).length - 1;

/** Every vote, or how one deputy voted in each. The data is one shared file, so it loads once for the whole site. */
export function ListaVotaciones({ personas, diputado }: { personas: Persona[]; diputado?: string }) {
  const [datos, setDatos] = useState<Votaciones | null>(null);
  const [fallo, setFallo] = useState(false);
  const [q, setQ] = useState("");
  const [expediente, setExpediente] = useState("");
  const [voto, setVoto] = useState("");
  const [limite, setLimite] = useState(PASO);
  const [abierta, setAbierta] = useState<Votacion | null>(null);

  useEffect(() => {
    fetch("/descargas/votaciones.json")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: Votaciones) => {
        const pedido = new URLSearchParams(location.search).get("expediente");
        if (pedido && d.votaciones.some((v) => v.expediente === pedido)) setExpediente(pedido);
        setDatos(d);
      })
      .catch(() => setFallo(true));
  }, []);

  const porSlug = useMemo(() => new Map(personas.map((p) => [p.slug, p])), [personas]);
  const { filas, expedientes } = useMemo(() => {
    const porSesion = Map.groupBy(datos?.votaciones ?? [], (v) => v.sesion);
    const usos = Map.groupBy(datos?.votaciones ?? [], (v) => v.expediente);
    return {
      filas: (datos?.sesiones ?? []).flatMap((s) => (porSesion.get(s.id) ?? []).map((v) => ({ s, v, texto: normal(`${v.propuesta} ${datos!.expedientes[v.expediente ?? ""] ?? ""} ${fecha(s.fecha)}`) }))),
      expedientes: [...usos].filter(([e]) => e).sort((a, b) => b[1].length - a[1].length) as [string, Votacion[]][],
    };
  }, [datos]);

  if (fallo) return <p>No se pudieron cargar las votaciones. Recargue la página para intentarlo de nuevo.</p>;
  if (!datos) return <p className="min-h-96 text-gris">Cargando las votaciones…</p>;

  const i = diputado ? datos.diputados.indexOf(diputado) : -1;
  const palabras = normal(q).split(/\s+/).filter(Boolean);
  const visibles = filas.filter(
    ({ v, texto }) => (!expediente || v.expediente === expediente) && (!voto || v.votos[i] === voto) && palabras.every((p) => texto.includes(p)),
  );
  const filtrar = (cambiar: (x: string) => void) => (e: { target: { value: string } }) => {
    cambiar(e.target.value);
    setLimite(PASO);
  };

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <input
          type="search"
          aria-label="Buscar votación"
          placeholder="Tema, número de moción o fecha"
          value={q}
          onChange={filtrar(setQ)}
          className="h-11 min-w-0 flex-1 basis-56 border border-gris px-3"
        />
        <select aria-label="Expediente" value={expediente} onChange={filtrar(setExpediente)} className="h-11 w-full min-w-0 border border-gris bg-white px-3 sm:w-80">
          <option value="">Todos los expedientes</option>
          {expedientes.map(([e, votos]) => (
            <option key={e} value={e}>
              {e} ({numero(votos.length)}){datos.expedientes[e] ? `: ${titulo(datos.expedientes[e])}` : ""}
            </option>
          ))}
        </select>
        {diputado && (
          <select aria-label="Voto" value={voto} onChange={filtrar(setVoto)} className="h-11 border border-gris bg-white px-3">
            <option value="">Cualquier voto</option>
            {["F", "C", "N", "A"].map((l) => (
              <option key={l} value={l}>
                {VOTO[l]}
              </option>
            ))}
          </select>
        )}
        <span aria-live="polite" className="text-sm text-gris">
          {numero(visibles.length)} de {numero(filas.length)}
        </span>
      </div>
      <ul className="border-t border-tinta">
        {visibles.slice(0, limite).map(({ s, v }, k) => (
          <li key={`${s.id}-${k}`} className="border-b border-linea">
            <details open={abierta === v} onToggle={(e) => (e.currentTarget.open ? setAbierta(v) : setAbierta((x) => (x === v ? null : x)))}>
              <summary className="grid cursor-pointer list-none gap-x-6 gap-y-1 py-4 hover:bg-hielo md:grid-cols-[9rem_1fr_15rem] [&::-webkit-details-marker]:hidden">
                <span className="text-sm text-gris">{fecha(s.fecha, true)}</span>
                <span className="min-w-0 break-words">
                  <span className="font-semibold">{v.propuesta}</span>
                  {v.expediente && datos.expedientes[v.expediente] && <span className="mt-0.5 line-clamp-2 text-sm text-gris">{titulo(datos.expedientes[v.expediente])}</span>}
                </span>
                <span className="text-sm md:text-right">
                  {diputado && <span className="block text-base font-semibold">{VOTO[v.votos[i]]}</span>}
                  <span className="cifra">
                    {contar(v.votos, "F")} a favor, {contar(v.votos, "C")} en contra
                  </span>
                  {v.resultado && <span className="block">{v.resultado}</span>}
                </span>
              </summary>
              {abierta === v && (
                <div className="pb-6 md:pl-[10.5rem]">
                  <p className="text-sm text-gris">
                    {nombreSesion(s)}, {fecha(s.fecha)}
                  </p>
                  {v.anuncio && (
                    <p className="mt-3 max-w-3xl bg-hielo p-3 text-sm">
                      El conteo anunciado en la sesión no coincide con esta lista. El acta dice: “{v.anuncio}”
                    </p>
                  )}
                  <Nombres votos={v.votos} personas={datos.diputados.map((slug) => porSlug.get(slug)!)} />
                </div>
              )}
            </details>
          </li>
        ))}
      </ul>
      {!visibles.length && <p className="py-6 text-gris">Ninguna votación coincide con el filtro.</p>}
      {visibles.length > limite && (
        <button type="button" onClick={() => setLimite(limite + 60)} className="mt-5 h-11 cursor-pointer border border-tinta px-5 font-semibold hover:bg-hielo">
          Mostrar más
        </button>
      )}
    </div>
  );
}
