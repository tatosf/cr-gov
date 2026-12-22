import { hierarchy, tree, type HierarchyPointNode } from "d3-hierarchy";
import datos from "@/data/estructura.json";

type Nodo = { id: string; nombre: string; sigla: string; padre: string | null; web: string | null; hijos?: Nodo[] };

function rama(padre: string | null): Nodo[] {
  return (datos as Nodo[]).filter((n) => (n.padre ?? null) === padre).map((n) => ({ ...n, hijos: rama(n.id) }));
}

const RADIO = 330;
const punto = (n: HierarchyPointNode<Nodo>) => [n.y * Math.cos(n.x - Math.PI / 2), n.y * Math.sin(n.x - Math.PI / 2)];

/** Estructura del Estado: árbol radial en pantallas grandes, lista en el teléfono. */
export function Estructura() {
  const ramas = rama(null);
  const raiz = tree<Nodo>()
    .size([2 * Math.PI, RADIO])
    .separation((a, b) => (a.parent === b.parent ? 1 : 2) / a.depth)(hierarchy<Nodo>({ id: "raiz", nombre: "Estado", sigla: "", padre: null, web: null, hijos: ramas }, (n) => n.hijos));
  return (
    <>
      <svg viewBox="-440 -420 880 740" className="mx-auto hidden w-full max-w-5xl md:block" role="img" aria-label="Estructura del Estado costarricense">
        {raiz.links().map((l) => {
          const [x0, y0] = punto(l.source);
          const [x1, y1] = punto(l.target);
          const m = (l.source.y + l.target.y) / 2;
          const c = (x: number) => [m * Math.cos(x - Math.PI / 2), m * Math.sin(x - Math.PI / 2)].join(",");
          return (
            <path
              key={l.target.data.id}
              d={`M${x0},${y0}C${l.source.depth ? c(l.source.x) : `${x0},${y0}`} ${c(l.target.x)} ${x1},${y1}`}
              fill="none"
              stroke="#b9c2da"
            />
          );
        })}
        {raiz.descendants().reverse().map((n) => {
          const [x, y] = punto(n);
          if (!n.depth) return <circle key="raiz" r="9" fill="var(--color-rojo)" />;
          const der = n.x < Math.PI;
          const giro = (n.x * 180) / Math.PI - (der ? 90 : 270);
          const cuerpo = (
            <g transform={`translate(${x},${y})`}>
              <title>{n.data.nombre}</title>
              <circle r={n.depth === 1 ? 7 : 4} fill={n.depth === 1 ? "var(--color-rojo)" : "var(--color-azul)"} />
              <text
                transform={n.depth === 1 ? undefined : `rotate(${giro})`}
                x={n.depth === 1 ? 0 : der ? 10 : -10}
                y={n.depth === 1 ? (y > 0.85 * n.y ? 20 : -14) : 0}
                dy="0.33em"
                textAnchor={n.depth === 1 ? "middle" : der ? "start" : "end"}
                fontSize={n.depth === 1 ? 14 : 11.5}
                fontWeight={n.depth === 1 ? 700 : 400}
                fill="var(--color-tinta)"
                stroke="#fff"
                strokeWidth="4"
                paintOrder="stroke"
              >
                {n.data.sigla}
              </text>
            </g>
          );
          return n.data.web ? (
            <a key={n.data.id} href={n.data.web} className="hover:underline">
              {cuerpo}
            </a>
          ) : (
            <g key={n.data.id}>{cuerpo}</g>
          );
        })}
      </svg>
      <div className="md:hidden">
        {ramas.map((r) => (
          <details key={r.id} className="border-b border-linea py-3">
            <summary className="cursor-pointer font-semibold">
              {r.nombre}
              {!!r.hijos?.length && ` (${r.hijos.length})`}
            </summary>
            <Lista nodos={r.hijos ?? []} />
          </details>
        ))}
      </div>
    </>
  );
}

function Lista({ nodos }: { nodos: Nodo[] }) {
  return (
    <ul className="mt-2 space-y-2 pl-4">
      {nodos.map((n) => (
        <li key={n.id}>
          {n.web ? (
            <a href={n.web} className="enlace">
              {n.nombre}
            </a>
          ) : (
            n.nombre
          )}
          {!!n.hijos?.length && <Lista nodos={n.hijos} />}
        </li>
      ))}
    </ul>
  );
}
