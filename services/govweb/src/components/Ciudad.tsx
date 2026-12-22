"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { FichaInstitucion } from "@/app/ciudad/datos/[archivo]/route";
import { CUBO, type Edificio } from "@/lib/ciudad";
import { CONTENEDOR, datoEn, valorEn, type Pila, type Serie } from "@/lib/dolares";
import { colones, dolares, fecha, normal, numero } from "@/lib/formato";
import { crearMundo, type Datos, type Mundo, type Vista } from "@/lib/mundo";

interface Cambio {
  fecha: string;
  compra: number;
}

const BOTON = "flex h-11 cursor-pointer items-center justify-center border-2 border-tinta bg-white px-4 font-semibold hover:bg-hielo aria-pressed:bg-azul aria-pressed:text-white";

function Ventana({ titulo, cerrar, children }: { titulo: string; cerrar?: () => void; children: ReactNode }) {
  return (
    <section aria-label={titulo} className="pointer-events-auto flex min-h-0 flex-col border-2 border-tinta bg-white shadow-[4px_4px_0_rgb(14_21_48/0.35)]">
      <div className="flex shrink-0 items-center justify-between gap-3 bg-azul py-1 pr-1 pl-3 text-white">
        <h2 className="py-1.5 leading-tight font-bold">{titulo}</h2>
        {cerrar && (
          <button type="button" onClick={cerrar} aria-label="Cerrar" className="size-9 shrink-0 cursor-pointer border border-white/60 text-lg leading-none hover:bg-white hover:text-azul">
            ×
          </button>
        )}
      </div>
      <div className="min-h-0 overflow-y-auto overscroll-contain p-3 text-sm">{children}</div>
    </section>
  );
}

/** One column per year. The chosen one is marked, and each one takes the city to its year. */
function Anios({ puntos, anio, formato, alCambiar }: { puntos: { anio: number; valor: number }[]; anio: number; formato: (n: number) => string; alCambiar: (a: number) => void }) {
  const max = Math.max(...puntos.map((p) => p.valor));
  return (
    <div className="mt-3">
      <div className="flex h-24 items-end gap-1 border-b border-tinta">
        {puntos.map((p) => (
          <button
            key={p.anio}
            type="button"
            title={`${p.anio}: ${formato(p.valor)}`}
            aria-label={`${p.anio}: ${formato(p.valor)}`}
            aria-pressed={p.anio === anio}
            onClick={() => alCambiar(p.anio)}
            className="group flex h-full min-w-0 flex-1 cursor-pointer items-end"
          >
            <span className="w-full bg-azul/35 group-hover:bg-azul-claro group-aria-pressed:bg-azul" style={{ height: `max(2px, ${(p.valor / max) * 100}%)` }} />
          </button>
        ))}
      </div>
      <p className="cifra flex justify-between text-gris">
        <span>{puntos[0].anio}</span>
        <span>{puntos.at(-1)!.anio}</span>
      </p>
    </div>
  );
}

function Filas({ datos }: { datos: { clave: string; nombre: string; valor: string; alTocar?: () => void }[] }) {
  return (
    <ul className="mt-1 divide-y divide-linea">
      {datos.map((d) => (
        <li key={d.clave} className="flex items-baseline justify-between gap-3 py-1.5">
          {d.alTocar ? (
            <button type="button" onClick={d.alTocar} className="enlace min-w-0 cursor-pointer text-left">
              {d.nombre}
            </button>
          ) : (
            <span className="min-w-0">{d.nombre}</span>
          )}
          <span className="cifra shrink-0 font-semibold">{d.valor}</span>
        </li>
      ))}
    </ul>
  );
}

function Institucion({ edificio: e, anio, alCambiar }: { edificio: Edificio; anio: number; alCambiar: (a: number) => void }) {
  const [ficha, setFicha] = useState<FichaInstitucion | "fallo" | null>(null);
  useEffect(() => {
    let vigente = true;
    fetch(`/ciudad/datos/${e.slug}.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((f) => vigente && setFicha(f))
      .catch(() => vigente && setFicha("fallo"));
    return () => {
      vigente = false;
    };
  }, [e.slug]);
  const anios = Object.entries(e.anios).map(([a, valor]) => ({ anio: Number(a), valor }));
  return (
    <>
      <p className="cifra text-2xl leading-tight font-bold">{colones(e.anios[anio] ?? 0)}</p>
      <p className="text-gris">adjudicados en {anio}</p>
      <Anios puntos={anios} anio={anio} formato={colones} alCambiar={alCambiar} />
      {ficha === null && <p className="mt-4 text-gris">Cargando contratos…</p>}
      {ficha === "fallo" && <p className="mt-4">No se pudieron cargar los contratos. Están en la página de la institución.</p>}
      {ficha && ficha !== "fallo" && (
        <>
          <h3 className="mt-5 font-bold">Proveedores con mayor monto desde 2023</h3>
          <Filas datos={ficha.proveedores.map((p) => ({ clave: p.nombre, nombre: p.nombre, valor: colones(p.monto) }))} />
          <h3 className="mt-5 font-bold">
            {ficha.total > ficha.contratos.length ? `Los ${ficha.contratos.length} contratos de mayor monto, de ${numero(ficha.total)}` : "Contratos"}
          </h3>
          <ul className="mt-1 divide-y divide-linea">
            {ficha.contratos.map((k, i) => (
              <li key={i} className="py-2">
                <p className="line-clamp-3">{k.descripcion}</p>
                <p className="text-gris">
                  <span className="cifra font-semibold text-tinta">{colones(k.monto)}</span>, {k.proveedor}, {fecha(k.fecha, true)}
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
      <Link href={`/contrataciones/${e.slug}`} className="enlace mt-3 inline-block font-semibold">
        Ver todos los datos de la institución
      </Link>
    </>
  );
}

/** Years with at least one figure in each view. */
const aniosDe = ({ ciudad, flujos, pilas }: Datos, v: Vista) =>
  v === "gasto" ? ciudad.anios.map(Number) : [...new Set([...flujos, ...pilas].flatMap((s) => s.puntos.map((p) => p.anio)))].sort((a, b) => a - b);

const textoPila = (p: Pila) => (n: number) => `${p.unidad}${numero(n, p.unidad ? 0 : 1)}`;

export function Ciudad({ hasta, hoy }: { hasta: string; hoy: Cambio }) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const marco = useRef<HTMLDivElement>(null);
  const mundo = useRef<Mundo | null>(null);
  const [datos, setDatos] = useState<Datos | null>(null);
  const [fallo, setFallo] = useState(false);
  const [vista, setVista] = useState<Vista>("gasto");
  const [anio, setAnio] = useState(Number(hasta.slice(0, 4)));
  const [elegido, setElegido] = useState<string | null>(null);
  const [abierta, setAbierta] = useState(true);
  const [corre, setCorre] = useState(false);
  const [q, setQ] = useState("");

  useEffect(() => {
    fetch("/ciudad.json")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: Datos) => {
        const inicial = decodeURIComponent(location.hash.slice(1));
        setDatos(d);
        if (inicial === "dolares") {
          setVista("dolares");
          setAnio(d.flujos[0].puntos.at(-1)!.anio);
        } else if (d.ciudad.edificios.some((e) => e.slug === inicial)) setElegido(inicial);
        // On a phone the panel would cover the city.
        if (!inicial && innerWidth < 768) setAbierta(false);
      })
      .catch(() => setFallo(true));
  }, []);

  useEffect(() => {
    if (!datos || !lienzo.current) return;
    const m = crearMundo(lienzo.current, datos, {
      alElegir: (id) => {
        setElegido(id);
        if (id) setAbierta(true);
      },
    });
    mundo.current = m;
    return () => m.destruir();
  }, [datos]);

  // The panel covers part of the map: what is framed goes in the free part.
  const cubierto = abierta || elegido !== null;
  useEffect(() => {
    const { clientWidth: w = 0, clientHeight: h = 0 } = marco.current ?? {};
    if (cubierto) mundo.current?.margen(w < 768 ? 0 : 384, w < 768 ? h * 0.46 : 60);
    else mundo.current?.margen(0, 60);
  }, [datos, cubierto]);
  useEffect(() => mundo.current?.poner(vista, anio), [datos, vista, anio]);
  useEffect(() => {
    if (elegido) mundo.current?.elegir(elegido);
    else mundo.current?.elegir(null);
    if (datos) history.replaceState(null, "", elegido && !elegido.includes(":") ? `#${elegido}` : vista === "dolares" ? "#dolares" : location.pathname);
  }, [datos, elegido, vista]);
  useEffect(() => {
    mundo.current?.encuadrar(vista);
  }, [datos, vista]);

  const anios = useMemo(() => {
    return datos ? aniosDe(datos, vista) : [];
  }, [datos, vista]);

  useEffect(() => {
    if (!corre) return;
    const i = anios.indexOf(anio);
    const t = setTimeout(() => (i < anios.length - 1 ? setAnio(anios[i + 1]) : setCorre(false)), vista === "gasto" ? 1900 : 1100);
    return () => clearTimeout(t);
  }, [corre, anio, anios, vista]);

  function ver(v: Vista) {
    setVista(v);
    setElegido(null);
    setCorre(false);
    if (v === "dolares") setAbierta(true);
    // The dollar view opens on a year that has every figure.
    const lista = v === "gasto" ? aniosDe(datos!, v) : datos!.flujos[0].puntos.map((p) => p.anio);
    if (!lista.includes(anio)) setAnio(lista.at(-1)!);
    if (v === vista) mundo.current?.encuadrar(v);
  }
  function ir(id: string) {
    setElegido(id);
    setAbierta(true);
    setQ("");
  }
  function tocar() {
    if (!corre && anio === anios.at(-1)) setAnio(anios[0]);
    setCorre(!corre);
  }
  const elegirAnio = (a: number) => {
    setCorre(false);
    setAnio(a);
  };

  const edificios = datos?.ciudad.edificios ?? [];
  const edificio = edificios.find((e) => e.slug === elegido);
  const serie: Serie | undefined = datos?.flujos.find((f) => `puerto:${f.clave}` === elegido) ?? datos?.pilas.find((p) => `plaza:${p.clave}` === elegido);
  const palabras = normal(q).split(/\s+/).filter(Boolean);
  const hallados = palabras.length ? edificios.filter((e) => palabras.every((p) => normal(`${e.nombre} ${e.corto}`).includes(p))).slice(0, 6) : [];

  let ventana: ReactNode = null;
  if (datos && edificio)
    ventana = (
      <Ventana titulo={edificio.nombre} cerrar={() => setElegido(null)}>
        <Institucion key={edificio.slug} edificio={edificio} anio={anio} alCambiar={elegirAnio} />
      </Ventana>
    );
  else if (datos && serie) {
    const formato = "pieza" in serie ? textoPila(serie as Pila) : dolares;
    const v = valorEn(serie, anio);
    ventana = (
      <Ventana titulo={serie.nombre} cerrar={() => setElegido(null)}>
        <p className="cifra text-2xl leading-tight font-bold">{v === undefined ? "Sin dato" : formato(v)}</p>
        <p className="text-gris">{datoEn(serie, anio)?.fecha ? `al ${fecha(datoEn(serie, anio)!.fecha!)}, compra` : `en ${anio}`}</p>
        <Anios puntos={serie.puntos} anio={anio} formato={formato} alCambiar={elegirAnio} />
        <p className="mt-4">{serie.nota}</p>
        <Link href={"pieza" in serie ? "/economia#colon" : "/economia#dolares"} className="enlace mt-3 inline-block font-semibold">
          Ver las series en gráficos y tablas
        </Link>
      </Ventana>
    );
  } else if (datos && abierta && vista === "gasto") {
    const total = (a: number) => edificios.reduce((s, e) => s + (e.anios[a] ?? 0), 0);
    ventana = (
      <Ventana titulo={`Gasto adjudicado en ${anio}`} cerrar={() => setAbierta(false)}>
        <p className="cifra text-2xl leading-tight font-bold">{colones(total(anio))}</p>
        <p className="text-gris">{anio === Number(hasta.slice(0, 4)) ? `en SICOP, hasta el ${fecha(hasta)}` : "en SICOP. La fuente casi no trae datos de enero."}</p>
        <Anios puntos={anios.map((a) => ({ anio: a, valor: total(a) }))} anio={anio} formato={colones} alCambiar={elegirAnio} />
        <h3 className="mt-5 font-bold">Instituciones con mayor monto en {anio}</h3>
        <Filas
          datos={[...edificios]
            .sort((a, b) => (b.anios[anio] ?? 0) - (a.anios[anio] ?? 0))
            .slice(0, 10)
            .map((e) => ({ clave: e.slug, nombre: e.nombre, valor: colones(e.anios[anio] ?? 0), alTocar: () => ir(e.slug) }))}
        />
        <Link href="/contrataciones" className="enlace mt-3 inline-block font-semibold">
          Ver todas las contrataciones
        </Link>
      </Ventana>
    );
  } else if (datos && abierta) {
    const filas = (sentido: string) =>
      datos.flujos
        .filter((f) => f.sentido === sentido)
        .map((f) => ({ clave: f.clave, nombre: f.nombre, valor: valorEn(f, anio) === undefined ? "sin dato" : dolares(valorEn(f, anio)!), alTocar: () => ir(`puerto:${f.clave}`) }));
    ventana = (
      <Ventana titulo={`Dólares y precios en ${anio}`} cerrar={() => setAbierta(false)}>
        {valorEn(datos.flujos[0], anio) === undefined && (
          <p className="mb-3 bg-hielo p-2">El Banco Mundial aún no publica las cifras de {anio}. El colón usa el tipo de cambio más reciente de Hacienda.</p>
        )}
        <h3 className="font-bold">Colón y precios</h3>
        <Filas datos={datos.pilas.map((p) => ({ clave: p.clave, nombre: p.nombre, valor: valorEn(p, anio) === undefined ? "sin dato" : textoPila(p)(valorEn(p, anio)!), alTocar: () => ir(`plaza:${p.clave}`) }))} />
        <p className="mt-2 bg-hielo p-2">
          Al {fecha(hoy.fecha)}, ₡1 millón equivale a <strong className="cifra">${numero(1_000_000 / hoy.compra)}</strong>, con el dólar a ₡{numero(hoy.compra, 2)} (compra).
        </p>
        <h3 className="mt-5 flex items-center gap-2 font-bold">
          <span aria-hidden className="size-3 bg-azul-claro" />
          Entra al país
        </h3>
        <Filas datos={filas("entra")} />
        <h3 className="mt-5 flex items-center gap-2 font-bold">
          <span aria-hidden className="size-3 bg-[#e07b39]" />
          Sale del país
        </h3>
        <Filas datos={filas("sale")} />
        <Link href="/economia#colon" className="enlace mt-3 inline-block font-semibold">
          Ver las series en gráficos y tablas
        </Link>
      </Ventana>
    );
  }

  return (
    <div ref={marco} className="relative h-[calc(100dvh-7rem)] min-h-[34rem] overflow-hidden bg-[#4aa3cf] md:h-[calc(100dvh-4rem)]">
      <canvas
        ref={lienzo}
        tabIndex={0}
        role="application"
        aria-label="Mapa de la ciudad. Flechas para moverse, más y menos para acercar. Las mismas cifras están en el panel y en el buscador."
        className="absolute inset-0 size-full cursor-grab touch-none focus-visible:-outline-offset-4 active:cursor-grabbing"
      />
      {!datos && (
        <p role="status" className="absolute inset-x-0 top-1/2 text-center text-lg font-semibold text-white">
          {fallo ? "No se pudo cargar la ciudad. Recargue la página o consulte Contrataciones." : "Construyendo la ciudad…"}
        </p>
      )}
      {datos && (
        <>
          <div className="pointer-events-none absolute inset-x-3 top-3 flex flex-wrap items-start gap-2 md:right-[25rem] [&>*]:pointer-events-auto">
            <div role="group" aria-label="Qué mostrar" className="flex">
              <button type="button" aria-pressed={vista === "gasto"} onClick={() => ver("gasto")} className={BOTON}>
                Gasto del Estado
              </button>
              <button type="button" aria-pressed={vista === "dolares"} onClick={() => ver("dolares")} className={`${BOTON} -ml-0.5`}>
                Dólares y precios
              </button>
            </div>
            <div className="relative w-full max-w-72">
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && hallados[0] && ir(hallados[0].slug)}
                placeholder="Buscar institución"
                aria-label="Buscar institución"
                className="h-11 w-full border-2 border-tinta bg-white px-3"
              />
              {palabras.length > 0 && (
                <ul className="absolute inset-x-0 top-full z-10 -mt-0.5 border-2 border-tinta bg-white text-sm">
                  {hallados.map((e) => (
                    <li key={e.slug}>
                      <button type="button" onClick={() => ir(e.slug)} className="w-full cursor-pointer px-3 py-2 text-left hover:bg-hielo">
                        {e.nombre}
                      </button>
                    </li>
                  ))}
                  {!hallados.length && <li className="px-3 py-2">Ninguna institución con ese nombre.</li>}
                </ul>
              )}
            </div>
          </div>

          <div className="pointer-events-none absolute inset-x-3 bottom-[4.5rem] flex max-h-[46%] flex-col justify-end md:top-3 md:bottom-3 md:left-auto md:max-h-none md:w-88 md:justify-start">
            {ventana ?? (
              <button type="button" onClick={() => setAbierta(true)} className={`${BOTON} pointer-events-auto self-end`}>
                Ver cifras
              </button>
            )}
          </div>

          <div className="absolute bottom-3 left-3 flex max-w-[calc(100%-1.5rem)] items-end gap-2 max-md:right-3">
            <div className="flex h-13 min-w-0 flex-1 items-center gap-3 border-2 border-tinta bg-white pr-3 pl-1 md:w-[26rem] md:flex-none">
              <button type="button" onClick={tocar} aria-label={corre ? "Pausar" : "Ver pasar los años"} className="size-10 shrink-0 cursor-pointer bg-azul text-white hover:bg-azul-claro">
                <svg viewBox="0 0 20 20" className="mx-auto size-5 fill-current" aria-hidden>
                  <path d={corre ? "M5 4h3.5v12H5zM11.5 4H15v12h-3.5z" : "M6 3.5v13l10-6.5z"} />
                </svg>
              </button>
              <input
                type="range"
                min={anios[0]}
                max={anios.at(-1)}
                value={anio}
                onChange={(e) => elegirAnio(Number(e.target.value))}
                aria-label="Año"
                className="h-11 min-w-0 flex-1 cursor-pointer accent-azul"
              />
              <output className="cifra text-2xl font-extrabold">{anio}</output>
            </div>
            <div className="hidden md:flex">
              <button type="button" onClick={() => mundo.current?.acercar(0.75)} aria-label="Alejar" className={`${BOTON} h-13 text-xl`}>
                −
              </button>
              <button type="button" onClick={() => mundo.current?.acercar(1.33)} aria-label="Acercar" className={`${BOTON} -ml-0.5 h-13 text-xl`}>
                +
              </button>
            </div>
          </div>
          <p className="pointer-events-none absolute bottom-[4.75rem] left-3 hidden max-w-[26rem] bg-tinta/85 px-3 py-1.5 text-sm text-white md:block">
            {vista === "gasto" ? `Cada cubo del ancho de una casilla = ${colones(CUBO)}.` : `1 contenedor = ${dolares(CONTENEDOR)}. ${datos.pilas.map((p) => p.leyenda).filter((l, i, xs) => xs.indexOf(l) === i).join(". ")}.`}{" "}
            <a href="#lectura" className="pointer-events-auto underline underline-offset-3">
              Cómo leerla
            </a>
          </p>
        </>
      )}
    </div>
  );
}
