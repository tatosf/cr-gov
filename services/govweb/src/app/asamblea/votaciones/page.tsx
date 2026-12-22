import type { Metadata } from "next";
import { ListaVotaciones } from "@/components/ListaVotaciones";
import { Encabezado, Nota } from "@/components/ui";
import { FuenteActas } from "@/components/FuenteActas";
import { api } from "@/lib/api";
import { fecha, numero } from "@/lib/formato";
import { personas } from "@/lib/nombres";

export const metadata: Metadata = {
  title: "Votaciones del Plenario",
  description: "Cómo votó cada diputación en cada votación nominal del Plenario desde mayo de 2026.",
};

export default async function PaginaVotaciones() {
  const [{ diputados }, v] = await Promise.all([api.asamblea(), api.votaciones()]);
  return (
    <>
      <Encabezado titulo="Votaciones del Plenario">
        <p>
          {numero(v.votaciones.length)} votaciones nominales en {v.sesiones.length} sesiones, del {fecha(v.sesiones.at(-1)!.fecha)} al {fecha(v.sesiones[0].fecha)}. Abra una para ver el voto de cada diputación.
        </p>
      </Encabezado>
      <div className="ancho py-10">
        <ListaVotaciones personas={personas(diputados)} />
        <Nota>
          El título de cada votación es el que aparece en el acta. “No votó” y “No aparece en la votación” reproducen las listas del acta, que no indica el motivo. Una misma moción puede votarse más de una vez.
          En {v.votaciones.filter((x) => x.anuncio).length} votaciones el conteo anunciado no coincide con la lista: se muestran los dos.
        </Nota>
        <FuenteActas csv="votaciones" />
      </div>
    </>
  );
}
