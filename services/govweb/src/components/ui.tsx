import type { ReactNode } from "react";
import { colones } from "@/lib/formato";

export function Encabezado({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <div className="bg-azul text-white">
      <div className="ancho py-10 md:py-14">
        <h1 className="max-w-4xl text-4xl leading-[1.05] font-extrabold md:text-5xl">{titulo}</h1>
        {children && <div className="mt-4 max-w-2xl text-lg text-white/85">{children}</div>}
      </div>
    </div>
  );
}

export function Seccion({ titulo, intro, children, id }: { titulo: string; intro?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <section id={id} className="ancho py-10 md:py-14">
      <h2 className="max-w-3xl text-2xl leading-tight font-bold md:text-3xl">{titulo}</h2>
      {intro && <div className="mt-2 max-w-2xl text-gris">{intro}</div>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

export function Fuente({ href, children }: { href: string; children: ReactNode }) {
  return (
    <p className="mt-4 text-sm text-gris">
      Fuente:{" "}
      <a href={href} className="enlace">
        {children}
      </a>
    </p>
  );
}

export function Nota({ children }: { children: ReactNode }) {
  return <p className="mt-6 max-w-3xl bg-hielo p-4 text-sm leading-relaxed text-tinta">{children}</p>;
}

export function Cifras({ datos }: { datos: { valor: string; texto: ReactNode }[] }) {
  return (
    <dl className="grid gap-x-10 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
      {datos.map((d) => (
        <div key={d.valor + String(d.texto)} className="flex flex-col-reverse justify-end">
          <dt className="mt-1 text-gris">{d.texto}</dt>
          <dd className="cifra text-3xl leading-tight font-bold">{d.valor}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Barras horizontales: nombre, valor y una barra proporcional al mayor. */
export function Barras({ datos }: { datos: { nombre: ReactNode; monto: number; clave: string }[] }) {
  const max = Math.max(...datos.map((d) => d.monto));
  return (
    <ol className="space-y-3">
      {datos.map((d) => (
        <li key={d.clave}>
          <div className="flex items-baseline justify-between gap-4">
            <span className="min-w-0">{d.nombre}</span>
            <span className="cifra shrink-0 text-sm font-semibold">{colones(d.monto)}</span>
          </div>
          <div className="mt-1 h-2 rounded-r-sm bg-azul" style={{ width: `${Math.max(0.4, (d.monto / max) * 100)}%` }} />
        </li>
      ))}
    </ol>
  );
}
