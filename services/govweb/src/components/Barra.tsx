"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { normal } from "@/lib/formato";

const PAGINAS = [
  ["/ciudad", "Ciudad"],
  ["/vote", "Vote usted"],
  ["/presupuesto", "Presupuesto"],
  ["/contrataciones", "Contrataciones"],
  ["/asamblea", "Asamblea"],
  ["/gobierno", "Gobierno"],
  ["/economia", "Economía"],
  ["/datos", "Datos"],
] as const;

interface Entrada {
  n: string;
  t: string;
  u: string;
}

export function Barra() {
  const ruta = usePathname();
  const router = useRouter();
  const dialogo = useRef<HTMLDialogElement>(null);
  const [indice, setIndice] = useState<Entrada[] | null>(null);
  const [fallo, setFallo] = useState(false);
  const [q, setQ] = useState("");

  function abrir() {
    dialogo.current?.showModal();
    if (indice) return;
    setFallo(false);
    fetch("/indice.json")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(setIndice)
      .catch(() => setFallo(true));
  }

  // The menu scrolls on phones: keep the current section in view.
  useEffect(() => {
    const menu = document.getElementById("menu");
    const actual = menu?.querySelector<HTMLElement>("[aria-current=page]");
    if (menu && actual) menu.scrollLeft = actual.offsetLeft - menu.clientWidth / 2 + actual.clientWidth / 2;
  }, [ruta]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        document.getElementById("abrir-busqueda")?.click();
      }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, []);

  const palabras = normal(q).split(/\s+/).filter(Boolean);
  const resultados = palabras.length && indice ? indice.filter((e) => palabras.every((p) => normal(e.n).includes(p))).sort((a, b) => a.n.length - b.n.length).slice(0, 8) : [];

  function ir(u: string) {
    dialogo.current?.close();
    setQ("");
    router.push(u);
  }

  return (
    <header className="sticky top-0 z-40 border-b border-linea bg-white">
      <div className="ancho flex flex-wrap items-center gap-x-6 lg:h-16 lg:flex-nowrap">
        <Link href="/" className="flex h-14 items-center gap-2 text-xl font-extrabold tracking-tight">
          <span aria-hidden className="flex h-6 w-8 flex-col">
            <i className="flex-1 bg-azul" />
            <i className="flex-1 bg-white" />
            <i className="flex-[2] bg-rojo" />
            <i className="flex-1 bg-white" />
            <i className="flex-1 bg-azul" />
          </span>
          GobiernoCR
        </Link>
        <button
          id="abrir-busqueda"
          type="button"
          onClick={abrir}
          className="ml-auto h-11 cursor-pointer border border-linea px-4 text-gris hover:border-tinta lg:order-last lg:h-10"
        >
          Buscar
        </button>
        <nav id="menu" aria-label="Secciones" className="relative -mx-4 flex w-screen overflow-x-auto px-2 lg:mx-0 lg:w-auto lg:px-0">
          {PAGINAS.map(([u, t]) => (
            <Link
              key={u}
              href={u}
              aria-current={ruta.startsWith(u) ? "page" : undefined}
              className="flex h-11 shrink-0 items-center border-b-3 border-transparent px-3 hover:text-azul aria-[current=page]:border-rojo aria-[current=page]:font-semibold lg:h-16"
            >
              {t}
            </Link>
          ))}
        </nav>
      </div>

      <dialog
        ref={dialogo}
        aria-label="Buscar"
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
        className="mx-auto mt-[10vh] w-[min(38rem,calc(100vw-2rem))] bg-white p-0 text-tinta shadow-2xl backdrop:bg-tinta/60"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (resultados[0]) ir(resultados[0].u);
          }}
        >
          <input
            autoFocus
            type="search"
            aria-label="Institución o diputación"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Institución o diputación"
            className="h-14 w-full border-b border-linea px-4 text-lg outline-none"
          />
        </form>
        <ul className="max-h-[60vh] overflow-y-auto">
          {resultados.map((r) => (
            <li key={r.u}>
              <button type="button" onClick={() => ir(r.u)} className="block w-full cursor-pointer px-4 py-3 text-left hover:bg-hielo focus-visible:bg-hielo">
                <span className="font-semibold">{r.n}</span>
                <span className="block text-sm text-gris">{r.t}</span>
              </button>
            </li>
          ))}
        </ul>
        {fallo && <p className="p-4">No se pudo cargar el buscador. Cierre esta ventana e intente de nuevo.</p>}
        {!fallo && palabras.length > 0 && indice && !resultados.length && <p className="p-4 text-gris">No hay resultados para “{q}”.</p>}
      </dialog>
    </header>
  );
}
