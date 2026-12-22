import type { Economia } from "@cr-gov/api-client";
import { Linea } from "@/components/graficos";
import { Cifras, Fuente, Nota, Seccion } from "@/components/ui";
import { enDolares, nivelDePrecios } from "@/lib/colon";
import { fecha, numero } from "@/lib/formato";

const MONTO = 1_000_000;

export function ColonDolar({ indicadores: e, tipo_cambio: diario }: Economia) {
  const hoy = diario.at(-1)!;
  return (
    <Seccion titulo="Colón y dólar" id="colon" intro={<p>Dato más reciente y promedios anuales.</p>}>
      <Cifras
        datos={[
          { valor: `₡${numero(hoy.compra, 2)}`, texto: `compra del dólar, ${fecha(hoy.fecha)}` },
          { valor: `₡${numero(hoy.venta, 2)}`, texto: `venta del dólar, ${fecha(hoy.fecha)}` },
          { valor: `$${numero(MONTO / hoy.compra)}`, texto: `equivalen a ₡1 millón, ${fecha(hoy.fecha)}` },
        ]}
      />
      <div className="mt-10 grid gap-x-10 gap-y-12 sm:grid-cols-2">
        <Linea titulo="Tipo de cambio" nota="colones por dólar, promedio del año" serie={e.colones_por_dolar} unidad="" />
        <Linea
          titulo="Costo en dólares de pagar ₡1 millón"
          nota="dólares, al tipo de cambio promedio del año"
          serie={enDolares(MONTO, e.colones_por_dolar)}
          unidad=""
        />
        <Linea
          titulo="Nivel de precios frente a Estados Unidos"
          nota="Estados Unidos = 100"
          serie={nivelDePrecios(e.paridad, e.colones_por_dolar)}
          unidad=""
        />
        <Linea titulo="Tipo de cambio efectivo real" nota="índice frente a los socios comerciales, 2010 = 100" serie={e.cambio_real} unidad="" />
      </div>
      <Nota>
        Costo de ₡1 millón = 1.000.000 ÷ tipo de cambio. El dato más reciente usa el de compra, el que recibe quien vende dólares. Nivel de precios =
        paridad de poder adquisitivo ÷ tipo de cambio × 100. En el índice efectivo real, un valor más alto indica apreciación del colón frente a las
        monedas de los socios comerciales, ajustada por los precios de cada país.
      </Nota>
      <Fuente href="https://data.worldbank.org/country/costa-rica">Banco Mundial, series anuales</Fuente>
      <Fuente href="https://api.hacienda.go.cr/indicadores/tc">Ministerio de Hacienda, dato más reciente</Fuente>
    </Seccion>
  );
}
