import type { Metadata } from "next";
import { ColonDolar } from "@/components/ColonDolar";
import { Linea } from "@/components/graficos";
import { Encabezado, Fuente, Nota, Seccion } from "@/components/ui";
import { api } from "@/lib/api";
import { flujos } from "@/lib/dolares";

export const metadata: Metadata = {
  title: "Economía y sociedad",
  description: "Tipo de cambio, nivel de precios, pobreza, empleo, inflación, homicidios y gasto social de Costa Rica.",
};

export default async function Economia() {
  const economia = await api.economia();
  const e = economia.indicadores;
  return (
    <>
      <Encabezado titulo="Indicadores económicos y sociales">
        <p>Series anuales desde 2010 y tipo de cambio más reciente.</p>
      </Encabezado>
      <ColonDolar {...economia} />
      <Seccion titulo="Dólares que entran y salen del país" id="dolares" intro={<p>Miles de millones de dólares por año.</p>}>
        {(["entra", "sale"] as const).map((sentido) => (
          <div key={sentido} className="mb-12">
            <h3 className="mb-6 text-xl font-bold">{sentido === "entra" ? "Entra" : "Sale"}</h3>
            <div className="grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {flujos(e)
                .filter((f) => f.sentido === sentido)
                .map((f) => (
                  <Linea key={f.clave} titulo={f.nombre} nota={f.nota} serie={f.puntos.map((p) => ({ ...p, valor: p.valor / 1e9 }))} unidad="" />
                ))}
            </div>
          </div>
        ))}
        <Nota>
          Transacciones con el exterior según la balanza de pagos, en dólares corrientes. No miden cuántos de esos dólares se cambiaron por colones. No
          están todas las partidas, así que la resta de entradas y salidas no da el saldo de la balanza. Cada gráfico tiene su propia escala.
        </Nota>
        <Fuente href="https://data.worldbank.org/country/costa-rica">Banco Mundial, balanza de pagos</Fuente>
      </Seccion>
      <Seccion titulo="Indicadores anuales">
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
    </>
  );
}
