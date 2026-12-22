import type { Metadata } from "next";
import { FuenteActas } from "@/components/FuenteActas";
import { Juego } from "@/components/Juego";
import { Encabezado } from "@/components/ui";
import { personasEnOrden, ultimosDebates } from "@/lib/debates";

export const metadata: Metadata = {
  title: "Vote usted",
  description: "Vote los mismos proyectos de ley que votó la Asamblea y compare sus votos con los de cada diputación.",
};

export default async function PaginaVote() {
  const [debates, personas] = await Promise.all([ultimosDebates(), personasEnOrden()]);
  return (
    <>
      <Encabezado titulo="Vote usted">
        <p>Estos son los {debates.length} proyectos que el Plenario ha votado en primer o segundo debate desde mayo de 2026, del más reciente al más antiguo. Vote y vea cómo votó cada diputación.</p>
      </Encabezado>
      <div className="ancho py-8 md:py-10">
        <Juego debates={debates} personas={personas} />
        <FuenteActas csv="votaciones" />
      </div>
    </>
  );
}
