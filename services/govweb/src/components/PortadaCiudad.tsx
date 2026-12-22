"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { crearMundo, type Datos, type Mundo } from "@/lib/mundo";

/** The city as a picture that leads to the real one. It does not move with the pointer, so the page still scrolls. */
export function PortadaCiudad() {
  const lienzo = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let [vigente, mundo]: [boolean, Mundo | null] = [true, null];
    fetch("/ciudad.json")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: Datos) => {
        if (!vigente || !lienzo.current) return;
        mundo = crearMundo(lienzo.current, d, { quieto: true });
        mundo.poner("gasto", Number(d.ciudad.anios.at(-1)));
      })
      .catch(() => {}); // Without the picture, the links below still work.
    return () => {
      vigente = false;
      mundo?.destruir();
    };
  }, []);
  const boton = "flex h-12 items-center border-2 border-tinta px-5 font-semibold";
  return (
    <section aria-label="La ciudad del Estado" className="relative h-[62vh] min-h-104 overflow-hidden bg-[#4aa3cf]">
      <canvas ref={lienzo} aria-hidden className="absolute inset-0 size-full" />
      <Link href="/ciudad" aria-hidden tabIndex={-1} className="absolute inset-0" />
      <div className="ancho pointer-events-none absolute inset-x-0 bottom-5">
        <div className="pointer-events-auto max-w-md border-2 border-tinta bg-white p-4 shadow-[4px_4px_0_rgb(14_21_48/0.35)]">
          <h2 className="text-2xl leading-tight font-extrabold">La ciudad del Estado</h2>
          <p className="mt-1">Cada edificio es una institución. Su tamaño es lo que adjudicó en contratos en el año.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href="/ciudad" className={`${boton} bg-azul text-white hover:bg-azul-claro`}>
              Recorrer la ciudad
            </Link>
            <Link href="/ciudad#dolares" className={`${boton} hover:bg-hielo`}>
              Dólares y precios
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
