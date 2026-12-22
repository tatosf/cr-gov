import type { Metadata } from "next";
import { Linea } from "@/components/graficos";
import { Cifras, Encabezado, Fuente, Seccion } from "@/components/ui";
import { api } from "@/lib/api";
import { fecha, numero } from "@/lib/formato";

export const metadata: Metadata = {
  title: "Economía y sociedad",
  description: "Pobreza, empleo, inflación, homicidios y gasto social de Costa Rica, con cada cambio de gobierno marcado.",
};

export default async function Economia() {
  const { indicadores: e, tipo_cambio: tipoCambio } = await api.economia();
  const p = e.pobreza.at(-1)!;
  const antes = e.pobreza.at(-2)!;
  const tc = tipoCambio.at(-1)!;
  return (
    <>
      <Encabezado
        titulo={`La pobreza ${p.valor < antes.valor ? "bajó" : p.valor > antes.valor ? "subió" : "se mantuvo"} de ${numero(antes.valor, 1)}\u00a0% a ${numero(p.valor, 1)}\u00a0% en ${p.anio}`}
      >
        <p>Ocho indicadores desde 2010. Que algo cambie durante un gobierno no significa que ese gobierno lo haya causado.</p>
      </Encabezado>
      <Seccion titulo="Indicadores anuales" intro={<p>Las líneas verticales marcan el año en que asumió cada gobierno.</p>}>
        <div className="grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          <Linea titulo="Pobreza" nota="% de la población, línea nacional" serie={e.pobreza} />
          <Linea titulo="Desempleo" nota="% de la fuerza laboral, estimación OIT" serie={e.desempleo} />
          <Linea titulo="Crecimiento" nota="% anual del PIB" serie={e.crecimiento} />
          <Linea titulo="Inflación" nota="% anual, precios al consumidor" serie={e.inflacion} />
          <Linea titulo="Homicidios" nota="por cada 100.000 habitantes" serie={e.homicidios} unidad="" />
          <Linea titulo="Desigualdad" nota="índice de Gini, de 0 a 100" serie={e.desigualdad} unidad="" />
          <Linea titulo="Gasto en educación" nota="% del PIB, gasto público" serie={e.educacion} />
          <Linea titulo="Gasto en salud" nota="% del PIB, público y privado" serie={e.salud} />
        </div>
        <Fuente href="https://data.worldbank.org/country/costa-rica">Banco Mundial</Fuente>
      </Seccion>
      <Seccion titulo="Tipo de cambio del dólar">
        <Cifras
          datos={[
            { valor: `₡${numero(tc.compra, 2)}`, texto: `compra, ${fecha(tc.fecha)}` },
            { valor: `₡${numero(tc.venta, 2)}`, texto: `venta, ${fecha(tc.fecha)}` },
          ]}
        />
        <Fuente href="https://api.hacienda.go.cr/indicadores/tc">Ministerio de Hacienda</Fuente>
      </Seccion>
    </>
  );
}
