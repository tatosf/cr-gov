import type { Metadata } from "next";
import { Estructura } from "@/components/Estructura";
import { Encabezado, Fuente, Seccion } from "@/components/ui";
import type { Jerarca } from "@cr-gov/api-client";
import { api } from "@/lib/api";

export const metadata: Metadata = {
  title: "Gobierno 2026-2030",
  description: "Quién dirige cada ministerio e institución autónoma, y cómo está organizado el Estado costarricense.",
};

function Personas({ lista }: { lista: Jerarca[] }) {
  const cargos = Object.entries(Object.groupBy(lista, (j) => j.cargo));
  return (
    <ul className="grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
      {cargos.map(([cargo, personas]) => (
        <li key={cargo} className="border-t border-linea py-4">
          <p className="text-sm text-gris">{cargo}</p>
          {personas!.map((p) => (
            <p key={p.nombre} className={p.final ? "text-gris" : "text-lg font-semibold"}>
              {p.nombre}
              {p.final && <span className="block text-sm">hasta el {p.final.toLowerCase()}</span>}
            </p>
          ))}
          {personas!.every((p) => p.final) && <p className="mt-1 text-sm font-semibold text-rojo">La fuente no indica reemplazo</p>}
        </li>
      ))}
    </ul>
  );
}

export default async function Gobierno() {
  const jerarcas = await api.gobierno();
  const grupo = (g: string) => jerarcas.filter((j) => j.grupo === g);
  const [presidenta, ...vices] = grupo("presidencia");
  const salidas = jerarcas.filter((j) => j.grupo !== "presidencia" && j.final).length;
  return (
    <>
      <Encabezado titulo={`${presidenta.nombre} gobierna desde el ${presidenta.inicio}`}>
        <p>
          Con {vices.map((v) => v.nombre).join(" y ")} en las vicepresidencias.
          {salidas > 0 && ` ${salidas} jerarcas han dejado su cargo desde entonces.`}
        </p>
      </Encabezado>
      <Seccion titulo="Ministerios">
        <Personas lista={grupo("ministerios")} />
      </Seccion>
      <Seccion titulo="Instituciones autónomas y empresas públicas">
        <Personas lista={grupo("autonomas")} />
        <Fuente href="https://es.wikipedia.org/wiki/Anexo:Gabinete_de_Laura_Fern%C3%A1ndez_Delgado">
          Wikipedia, con referencias a La Gaceta (CC BY-SA)
        </Fuente>
      </Seccion>
      <Seccion titulo="Cómo está organizado el Estado" intro={<p>Las principales instituciones. Las que tienen enlace llevan a su sitio oficial.</p>}>
        <Estructura />
      </Seccion>
    </>
  );
}
