import type { Presupuesto } from "@cr-gov/api-client";
import { nombreCorto, sumar } from "@/lib/nombres";
import { colones, numero } from "@/lib/formato";

/** El presupuesto completo como una sola franja: cada bloque mide lo que recibe. */
export function Franja({ presupuesto }: { presupuesto: Presupuesto }) {
  const orden = presupuesto.instituciones;
  const total = sumar(presupuesto, "aprobado");
  const grandes = orden.slice(0, 8);
  const resto = orden.slice(8);
  const bloques = [
    ...grandes.map((i) => ({ nombre: nombreCorto(i), monto: i.aprobado, codigo: i.codigo })),
    { nombre: `Otras ${resto.length} instituciones`, monto: resto.reduce((s, i) => s + i.aprobado, 0), codigo: "resto" },
  ];
  const parte = (m: number) => (m / total) * 100;
  return (
    <ol className="flex flex-col gap-0.5 md:h-60 md:flex-row" aria-label={`Presupuesto ${presupuesto.anio} por destino`}>
      {bloques.map((b, i) => {
        const p = parte(b.monto);
        const angosto = p < 9;
        return (
          <li
            key={b.codigo}
            title={`${b.nombre}: ${colones(b.monto)}`}
            style={{ "--p": p } as React.CSSProperties}
            className={`relative flex min-h-11 items-center justify-between gap-3 px-3 py-2 md:min-h-0 md:min-w-0 md:flex-[var(--p)_1_0%] md:flex-col md:items-start md:p-3 ${
              i === 0 ? "min-h-32 bg-rojo text-white md:min-h-0" : i === 1 ? "min-h-20 bg-white text-tinta md:min-h-0" : "bg-[#c9d5f5] text-tinta"
            }`}
          >
            <span className={`font-semibold ${angosto ? "md:[writing-mode:vertical-rl]" : "text-lg leading-tight"}`}>{b.nombre}</span>
            <span className={`cifra font-extrabold ${i < 2 ? "text-4xl md:text-6xl" : angosto ? "text-lg md:text-base" : "text-2xl md:text-4xl"}`}>
              ₡{numero(p, 0)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
