import { PortadaCiudad } from "@/components/PortadaCiudad";
import { ListaFuentes } from "@/components/ListaFuentes";
import { VistaSemana } from "@/components/VistaSemana";
import { Cifras, Seccion } from "@/components/ui";
import { api } from "@/lib/api";
import { semanas } from "@/lib/debates";
import { colones, fecha, numero } from "@/lib/formato";
import { porAnio, sumar } from "@/lib/nombres";

export default async function Inicio() {
  const [asamblea, compras, presupuesto, estado] = await Promise.all([api.asamblea(), api.compras(), api.presupuesto(), api.fuentes()]);
  const { anio, monto } = porAnio(compras.meses).at(-1)!;
  return (
    <>
      <PortadaCiudad />
      <VistaSemana inicio={(await semanas())[0].inicio} />
      <Seccion titulo="Conjuntos de datos" intro={<p>La fuente de cada dato. Este sitio no agrega estimaciones ni opiniones propias.</p>}>
        <ListaFuentes estado={estado} />
      </Seccion>
      <Seccion titulo="Cifras generales">
        <Cifras
          datos={[
            { valor: colones(sumar(presupuesto, "aprobado")), texto: `presupuesto del Gobierno Central, ${presupuesto.anio}` },
            { valor: colones(monto), texto: `adjudicado en SICOP en ${anio}, hasta el ${fecha(compras.ultima_adjudicacion)}` },
            { valor: numero(compras.instituciones.length), texto: "instituciones con adjudicaciones desde 2023" },
            { valor: numero(asamblea.leyes.length), texto: "leyes publicadas en el periodo 2026-2030" },
          ]}
        />
      </Seccion>
    </>
  );
}
