import Link from "next/link";
import { VOTO } from "@/lib/votos";

export interface Persona {
  slug: string;
  nombre: string;
  partido: string;
  color: string;
}

/** Who voted what, by name. `personas` is in the order of the letters. */
export function Nombres({ votos, personas }: { votos: string; personas: Persona[] }) {
  return ["F", "C", "N", "A", "X"].map((letra) => {
    const suyos = personas.filter((_, i) => votos[i] === letra);
    if (!suyos.length) return null;
    return (
      <div key={letra} className="mt-4">
        <h4 className="text-sm font-semibold">
          {VOTO[letra]} ({suyos.length})
        </h4>
        <ul className="mt-1 gap-x-6 text-sm sm:columns-2 lg:columns-3">
          {suyos.map((p) => (
            <li key={p.slug} className="py-0.5">
              <i aria-hidden className="mr-2 inline-block size-2.5 rounded-full" style={{ background: p.color }} />
              <Link href={`/asamblea/${p.slug}`} className="hover:underline">
                {p.nombre}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    );
  });
}
