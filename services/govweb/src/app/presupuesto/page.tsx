import type { Metadata } from "next";
import { Franja } from "@/components/Franja";
import { Barras, Encabezado, Fuente, Nota, Seccion } from "@/components/ui";
import { api } from "@/lib/api";
import { colones, numero, porcentaje } from "@/lib/formato";
import { sumar } from "@/lib/nombres";

export const metadata: Metadata = {
  title: "Presupuesto de la República",
  description: "En qué se reparte el presupuesto de la República, institución por institución.",
};

function textoCambio(c: number): string {
  if (c >= 200) return `×${numero(c / 100 + 1)}`;
  if (Math.abs(c) < 0.05) return "sin cambio";
  return `${c > 0 ? "+" : "−"}${numero(Math.abs(c), Math.abs(c) < 10 ? 1 : 0)}\u00a0%`;
}

export default async function Presupuesto() {
  const presupuesto = await api.presupuesto();
  const { anio, instituciones: orden } = presupuesto;
  const totales = { gastado: sumar(presupuesto, "gastado"), autorizado: sumar(presupuesto, "autorizado"), aprobado: sumar(presupuesto, "aprobado") };
  const max = orden[0].aprobado;
  const cambio = (a: number, b: number) => ((b - a) / a) * 100;
  const total = cambio(totales.autorizado, totales.aprobado);
  return (
    <>
      <Encabezado titulo={`El presupuesto ${anio} es de ${colones(totales.aprobado)}`}>
        <p>
          Es {numero(Math.abs(total), 1)} % {total < 0 ? "menos" : "más"} que lo autorizado para {anio - 1} a agosto. Así se reparte cada ₡100:
        </p>
      </Encabezado>
      <div className="bg-azul pb-12">
        <div className="ancho">
          <Franja presupuesto={presupuesto} />
        </div>
      </div>

      <Seccion titulo={`${porcentaje(presupuesto.deuda, totales.aprobado)} del presupuesto se financia con deuda nueva`}>
        <div className="max-w-3xl">
          <Barras
            datos={[
              { clave: "c", nombre: "Impuestos y otros ingresos corrientes", monto: presupuesto.corrientes },
              { clave: "d", nombre: "Emisión de deuda", monto: presupuesto.deuda },
              { clave: "k", nombre: "Ingresos de capital", monto: presupuesto.capital },
            ]}
          />
        </div>
      </Seccion>

      <Seccion titulo="Institución por institución" intro={<p>El cambio compara la ley de {anio} con lo autorizado para {anio - 1} a agosto.</p>}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[44rem] text-left">
            <thead className="border-b border-tinta text-sm text-gris">
              <tr>
                <th className="py-2 pr-4 font-normal">Institución</th>
                <th className="px-4 text-right font-normal">Gastado {anio - 2}</th>
                <th className="px-4 text-right font-normal">Autorizado {anio - 1}</th>
                <th className="px-4 text-right font-normal">Ley {anio}</th>
                <th className="pl-4 text-right font-normal">Cambio</th>
              </tr>
            </thead>
            <tbody>
              {orden.map((i) => {
                const c = cambio(i.autorizado, i.aprobado);
                return (
                  <tr key={i.codigo} className="border-b border-linea align-top">
                    <th scope="row" className="w-2/5 py-3 pr-4 font-semibold">
                      {i.nombre}
                      <span className="mt-1.5 block h-1.5 rounded-r-sm bg-azul" style={{ width: `${Math.max(0.5, (i.aprobado / max) * 100)}%` }} />
                    </th>
                    <td className="px-4 py-3 text-right text-sm whitespace-nowrap">{colones(i.gastado)}</td>
                    <td className="px-4 py-3 text-right text-sm whitespace-nowrap">{colones(i.autorizado)}</td>
                    <td className="px-4 py-3 text-right text-sm font-semibold whitespace-nowrap">{colones(i.aprobado)}</td>
                    <td className="py-3 pl-4 text-right text-sm whitespace-nowrap">
                      {textoCambio(c)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="font-bold">
              <tr>
                <th scope="row" className="py-3 pr-4">
                  Total
                </th>
                <td className="px-4 text-right text-sm">{colones(totales.gastado)}</td>
                <td className="px-4 text-right text-sm">{colones(totales.autorizado)}</td>
                <td className="px-4 text-right text-sm">{colones(totales.aprobado)}</td>
                <td className="pl-4 text-right text-sm">{textoCambio(total)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
        <Fuente href={presupuesto.fuente}>Ley {presupuesto.ley}, publicada por la Asamblea Legislativa (PDF)</Fuente>
        <Nota>
          Un salto grande no siempre es más o menos gasto: a veces un programa pasa de un ministerio a otro. Los montos son los de la ley; la suma de
          las {orden.length} instituciones coincide exactamente con el total de ingresos aprobado.
        </Nota>
      </Seccion>
    </>
  );
}
