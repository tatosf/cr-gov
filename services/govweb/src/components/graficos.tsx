import { colones, fecha, numero } from "@/lib/formato";
import type { Punto } from "@cr-gov/api-client";

/** Monthly columns. A month missing in the source is marked, not drawn as zero. */
export function Columnas({ meses }: { meses: { mes: string; monto: number; lineas: number }[] }) {
  const max = Math.max(...meses.map((m) => m.monto));
  const anios = [...new Set(meses.map((m) => m.mes.slice(0, 4)))];
  return (
    <figure className="overflow-x-clip">
      <div className="relative flex h-64 items-end gap-px sm:gap-0.5" role="group" aria-label="Monto adjudicado por mes">
        {meses.map((m) => {
          const texto = m.lineas > 1 ? `${fecha(m.mes)}: ${colones(m.monto)}` : `${fecha(m.mes)}: sin datos en la fuente`;
          return (
            <div key={m.mes} tabIndex={0} aria-label={texto} className="marca flex h-full min-w-0 flex-1 items-end hover:bg-hielo">
              <div
                className={`w-full rounded-t-sm ${m.lineas > 1 ? (m.monto === max ? "bg-rojo" : "bg-azul") : "bg-linea"}`}
                style={{ height: `max(3px, ${(m.monto / max) * 100}%)` }}
              />
              <span
                className="globo absolute top-0 left-0 z-10 bg-tinta px-2 py-1 text-sm whitespace-nowrap text-white"
              >
                {texto}
              </span>
            </div>
          );
        })}
      </div>
      <div className="flex border-t border-tinta pt-1 text-sm text-gris">
        {anios.map((a) => (
          <span key={a} style={{ flex: meses.filter((m) => m.mes.startsWith(a)).length }}>
            {a}
          </span>
        ))}
      </div>
    </figure>
  );
}

const W = 360;
const H = 190;
const M = { arriba: 22, der: 42, abajo: 24, izq: 6 };

const GOBIERNOS = [
  { desde: 2014, nombre: "Solís" },
  { desde: 2018, nombre: "Alvarado" },
  { desde: 2022, nombre: "Chaves" },
  { desde: 2026, nombre: "Fernández" },
];

/** Yearly line with each change of government marked. */
export function Linea({ titulo, nota, serie, unidad = " %" }: { titulo: string; nota: string; serie: Punto[]; unidad?: string }) {
  const puntos = serie.filter((p) => p.anio >= 2010);
  const valores = puntos.map((p) => p.valor);
  const min = Math.min(0, ...valores);
  const max = Math.max(...valores);
  const x = (a: number) => M.izq + ((a - 2010) / (puntos.at(-1)!.anio - 2010)) * (W - M.izq - M.der);
  const y = (v: number) => M.arriba + ((max - v) / (max - min)) * (H - M.arriba - M.abajo);
  const ultimo = puntos.at(-1)!;
  return (
    <figure>
      <figcaption>
        <h3 className="text-lg font-bold">{titulo}</h3>
        <p className="text-sm text-gris">{nota}</p>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full overflow-visible" role="img" aria-label={`${titulo}: ${numero(ultimo.valor, 1)}${unidad} en ${ultimo.anio}`}>
        {GOBIERNOS.filter((g) => g.desde < ultimo.anio).map((g) => (
          <g key={g.nombre}>
            <line x1={x(g.desde)} x2={x(g.desde)} y1={M.arriba - 8} y2={H - M.abajo} stroke="var(--color-linea)" />
            <text x={x(g.desde) + 4} y={M.arriba - 8} fontSize="11" fill="var(--color-gris)">
              {g.nombre}
            </text>
          </g>
        ))}
        <line x1={M.izq} x2={W - M.der} y1={y(0)} y2={y(0)} stroke="var(--color-tinta)" />
        <polyline points={puntos.map((p) => `${x(p.anio)},${y(p.valor)}`).join(" ")} fill="none" stroke="var(--color-azul)" strokeWidth="2" strokeLinejoin="round" />
        <circle cx={x(ultimo.anio)} cy={y(ultimo.valor)} r="4" fill="var(--color-azul)" stroke="#fff" strokeWidth="2" />
        <text x={x(ultimo.anio) + 7} y={y(ultimo.valor) + 5} fontSize="14" fontWeight="700" fill="var(--color-tinta)">
          {numero(ultimo.valor, 1)}
        </text>
        <text x={M.izq} y={H - 6} fontSize="11" fill="var(--color-gris)">
          2010
        </text>
        <text x={x(ultimo.anio)} y={H - 6} fontSize="11" textAnchor="middle" fill="var(--color-gris)">
          {ultimo.anio}
        </text>
        {puntos.map((p) => {
          const ancho = (W - M.izq - M.der) / (puntos.length - 1);
          const cx = Math.min(Math.max(x(p.anio), 48), W - 48);
          return (
            <g key={p.anio} className="marca">
              <rect x={x(p.anio) - ancho / 2} y={0} width={ancho} height={H} fill="transparent" />
              <g className="globo">
                <circle cx={x(p.anio)} cy={y(p.valor)} r="5" fill="var(--color-azul)" stroke="#fff" strokeWidth="2" />
                <rect x={cx - 48} y={H - M.abajo + 4} width="96" height="20" fill="var(--color-tinta)" />
                <text x={cx} y={H - M.abajo + 18} fontSize="12" textAnchor="middle" fill="#fff">
                  {p.anio}: {numero(p.valor, 1)}
                  {unidad}
                </text>
              </g>
            </g>
          );
        })}
      </svg>
      <details className="text-sm text-gris">
        <summary className="cursor-pointer">Ver tabla</summary>
        <table className="mt-2 w-full max-w-xs">
          <tbody>
            {[...puntos].reverse().map((p) => (
              <tr key={p.anio} className="border-b border-linea">
                <th scope="row" className="py-1 text-left font-normal">
                  {p.anio}
                </th>
                <td className="text-right">
                  {numero(p.valor, 2)}
                  {unidad}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
