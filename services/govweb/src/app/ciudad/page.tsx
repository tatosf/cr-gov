import type { Metadata } from "next";
import { Ciudad } from "@/components/Ciudad";
import { Fuente, Nota, Seccion } from "@/components/ui";
import { api } from "@/lib/api";
import { CUBO } from "@/lib/ciudad";
import { CONTENEDOR } from "@/lib/dolares";
import { colones, dolares, fecha } from "@/lib/formato";

export const metadata: Metadata = {
  title: "La ciudad del Estado",
  description: "Lo que adjudica cada institución de Costa Rica, los dólares que entran y salen del país y los precios, como una ciudad que se puede recorrer.",
};

export default async function PaginaCiudad() {
  const [compras, economia] = await Promise.all([api.compras(), api.economia()]);
  return (
    <>
      <h1 className="sr-only">La ciudad del Estado</h1>
      <Ciudad hasta={compras.ultima_adjudicacion} hoy={economia.tipo_cambio.at(-1)!} />
      <Seccion titulo="Cómo leer la ciudad" id="lectura">
        <Nota>
          Cada edificio es una institución. Su volumen es proporcional al monto que adjudicó en SICOP en el año elegido: un cubo del ancho de una casilla
          equivale a {colones(CUBO)}. El terreno depende del año de mayor monto, por lo que entre un año y otro solo cambia la altura. Un lote sin edificio no
          tuvo adjudicaciones ese año. Los barrios agrupan las instituciones por su nombre; SICOP no publica esa clasificación. Los árboles, los
          vehículos y el volcán son decoración.
        </Nota>
        <Nota>
          Es el monto adjudicado en firme, no lo pagado. La fuente no publica adjudicaciones de enero desde 2024, y el año más reciente llega hasta el{" "}
          {fecha(compras.ultima_adjudicacion)}, por lo que los totales anuales están incompletos.
        </Nota>
        <Nota>
          En el puerto, cada contenedor equivale a {dolares(CONTENEDOR)}, redondeado al contenedor más cercano. Son transacciones con el exterior según la
          balanza de pagos. No miden cuántos de esos dólares se cambiaron por colones. No están todas las partidas de la balanza, así que la resta de
          entradas y salidas no da su saldo.
        </Nota>
        <Fuente href="https://www.sicop.go.cr/">SICOP, datos abiertos del Observatorio de Compra Pública</Fuente>
        <Fuente href="https://data.worldbank.org/country/costa-rica">Banco Mundial, balanza de pagos, tipo de cambio y precios</Fuente>
        <Fuente href="https://api.hacienda.go.cr/indicadores/tc">Ministerio de Hacienda, tipo de cambio más reciente</Fuente>
      </Seccion>
    </>
  );
}
