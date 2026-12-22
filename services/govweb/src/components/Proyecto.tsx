"use client";

import { useMemo, useState } from "react";
import { fecha as escribir } from "@/lib/formato";
import { useMisVotos, votar } from "@/lib/misvotos";
import { Nombres, type Persona } from "./Nombres";

export interface Debate {
  id: string;
  expediente: string;
  titulo: string;
  etapa: string;
  fecha: string;
  resultado: string | null;
  anuncio: string | null;
  votos: string;
}

const PASO = 21;
const FILAS = [
  { radio: 84, puestos: 10 },
  { radio: 110, puestos: 13 },
  { radio: 136, puestos: 16 },
  { radio: 162, puestos: 18 },
];

/** Seats in a half circle, ordered by angle so that each party sits together. */
function hemiciclo(n: number): [number, number][] {
  const asientos = FILAS.flatMap(({ radio, puestos }) =>
    Array.from({ length: puestos }, (_, i) => {
      const angulo = Math.PI - (Math.PI * i) / (puestos - 1);
      return { angulo, x: 280 + radio * Math.cos(angulo), y: 178 - radio * Math.sin(angulo) };
    }),
  ).sort((a, b) => b.angulo - a.angulo);
  // Someone who left still appears in old votes, so there can be more people than seats.
  return Array.from({ length: n }, (_, i) => {
    const { x, y } = asientos[Math.min(i, asientos.length - 1)];
    return [Math.round(x), Math.round(y)];
  });
}

/** In favor to the left, against to the right, the rest in the middle. */
function bandos(votos: string): [number, number][] {
  const puestos: Record<string, number> = { F: 0, C: 0, R: 0 };
  return [...votos].map((v) => {
    const grupo = v === "F" || v === "C" ? v : "R";
    const k = puestos[grupo]++;
    const columnas = grupo === "R" ? 3 : 10;
    const [c, f] = [k % columnas, Math.floor(k / columnas)];
    return [grupo === "F" ? 11 + c * PASO : grupo === "C" ? 549 - c * PASO : 259 + c * PASO, 60 + f * PASO];
  });
}

/** A bill voted in the Plenary. The visitor can vote first, and then the 57 deputies take their sides. */
export function Proyecto({ debate, personas }: { debate: Debate; personas: Persona[] }) {
  const mio = useMisVotos()[debate.id];
  const [ver, setVer] = useState(false);
  const abierto = ver || mio !== undefined;
  const orden = useMemo(() => personas.map((p, i) => ({ p, i })).sort((a, b) => a.p.partido.localeCompare(b.p.partido) || a.i - b.i), [personas]);
  const sillas = useMemo(() => hemiciclo(orden.length), [orden]);
  const lados = useMemo(() => bandos(orden.map(({ i }) => debate.votos[i]).join("")), [orden, debate.votos]);
  const contar = (l: string) => debate.votos.split(l).length - 1;
  const [favor, contra] = [contar("F"), contar("C")];
  const partidos = [...new Map(orden.map(({ p }) => [p.partido, p.color]))];

  return (
    <article className="border border-linea bg-white">
      <div className="grid gap-x-10 gap-y-5 p-5 md:grid-cols-[1fr_minmax(0,33rem)] md:p-7">
        <div>
          <p className="text-sm text-gris">
            {debate.etapa}, {escribir(debate.fecha)}
          </p>
          <h3 className="mt-1 line-clamp-6 text-xl leading-snug font-bold break-words" title={debate.titulo}>
            {debate.titulo}
          </h3>
          <p className="mt-1 text-sm text-gris">Expediente {debate.expediente}</p>
          {abierto ? (
            <div className="mt-5" aria-live="polite">
              <p className="text-2xl font-bold">{debate.resultado ?? "Resultado no anunciado en el acta"}</p>
              <p className="cifra">
                {favor} a favor, {contra} en contra, {debate.votos.length - favor - contra} sin voto
              </p>
              {mio && (
                <p className="mt-2 font-semibold text-azul">
                  Usted votó {mio === "F" ? "a favor" : "en contra"}, igual que {mio === "F" ? favor : contra} de {debate.votos.length} diputaciones.
                </p>
              )}
              {debate.anuncio && <p className="mt-3 bg-hielo p-3 text-sm">El conteo anunciado no coincide con la lista. El acta dice: “{debate.anuncio}”</p>}
            </div>
          ) : (
            <div className="mt-5">
              <p className="font-semibold">¿Cómo votaría usted?</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {(["F", "C"] as const).map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => votar(debate.id, l)}
                    className="h-12 cursor-pointer bg-azul px-6 font-semibold text-white transition-transform hover:bg-azul-claro active:scale-95"
                  >
                    {l === "F" ? "A favor" : "En contra"}
                  </button>
                ))}
                <button type="button" onClick={() => setVer(true)} className="h-12 cursor-pointer px-3 underline underline-offset-3">
                  Ver el resultado
                </button>
              </div>
            </div>
          )}
        </div>
        <div>
          <svg viewBox="0 0 560 196" className="w-full" role="img" aria-label={abierto ? `${favor} a favor y ${contra} en contra` : "Las diputaciones en sus curules, antes de votar"}>
            <g className={`transition-opacity duration-500 ${abierto ? "" : "opacity-0"}`} fontSize="17" fontWeight="700" fill="var(--color-tinta)">
              <text x="0" y="30">A favor: {favor}</text>
              <text x="560" y="30" textAnchor="end">
                En contra: {contra}
              </text>
              {favor + contra < debate.votos.length && (
                <text x="280" y="30" textAnchor="middle" fontWeight="400" fill="var(--color-gris)">
                  Sin voto: {debate.votos.length - favor - contra}
                </text>
              )}
            </g>
            {orden.map(({ p }, k) => {
              const [x, y] = abierto ? lados[k] : sillas[k];
              return (
                <circle key={p.slug} r="8.5" fill={p.color} className="ficha" style={{ transform: `translate(${x}px, ${y}px)`, transitionDelay: `${k * 9}ms` }}>
                  <title>{`${p.nombre}, ${p.partido}`}</title>
                </circle>
              );
            })}
          </svg>
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gris">
            {partidos.map(([nombre, color]) => (
              <li key={nombre}>
                <i aria-hidden className="mr-1.5 inline-block size-2.5 rounded-full" style={{ background: color }} />
                {nombre}
              </li>
            ))}
          </ul>
        </div>
      </div>
      {abierto && (
        <details className="border-t border-linea px-5 py-3 md:px-7">
          <summary className="cursor-pointer font-semibold">Ver el voto de cada diputación</summary>
          <Nombres votos={debate.votos} personas={personas} />
        </details>
      )}
    </article>
  );
}
