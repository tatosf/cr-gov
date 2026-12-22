"use client";

import { useState } from "react";
import { useMisVotos } from "@/lib/misvotos";
import { Coincidencias } from "./Coincidencias";
import type { Persona } from "./Nombres";
import { Proyecto, type Debate } from "./Proyecto";

/** One bill at a time. */
export function Juego({ debates, personas }: { debates: Debate[]; personas: Persona[] }) {
  const [divididas, setDivididas] = useState(false);
  const [i, setI] = useState(0);
  const mios = useMisVotos();
  const lista = divididas ? debates.filter((d) => d.votos.includes("C") && d.votos.includes("F")) : debates;
  const d = lista[i];
  const boton = "h-11 cursor-pointer border border-tinta px-5 font-semibold hover:bg-hielo disabled:cursor-default disabled:opacity-40";
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-3">
        <p className="cifra font-semibold">
          Proyecto {i + 1} de {lista.length}
        </p>
        <div aria-hidden className="h-2 min-w-32 flex-1 bg-linea">
          <div className="h-full bg-azul transition-[width]" style={{ width: `${((i + 1) / lista.length) * 100}%` }} />
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={divididas}
            onChange={(e) => {
              setDivididas(e.target.checked);
              setI(0);
            }}
            className="size-5 accent-azul"
          />
          Solo los que tuvieron votos a favor y en contra
        </label>
      </div>
      <Proyecto key={d.id} debate={d} personas={personas} />
      <div className="mt-4 flex justify-between">
        <button type="button" className={boton} disabled={i === 0} onClick={() => setI(i - 1)}>
          Anterior
        </button>
        <button type="button" className={boton} disabled={i === lista.length - 1} onClick={() => setI(i + 1)}>
          {mios[d.id] ? "Siguiente" : "Saltar"}
        </button>
      </div>
      <Coincidencias personas={personas} />
    </div>
  );
}
