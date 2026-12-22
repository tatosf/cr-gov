import type { Fuente } from "@cr-gov/api-client";
import Link from "next/link";
import { dia, fecha } from "@/lib/formato";

const FUENTES = [
  { clave: "presupuesto", nombre: "Presupuesto de la República", pagina: "/presupuesto", origen: "Ley de presupuesto, Asamblea Legislativa", url: "https://www.asamblea.go.cr/" },
  { clave: "compras", nombre: "Contrataciones públicas", pagina: "/contrataciones", origen: "SICOP, Observatorio de Compra Pública", url: "https://www.sicop.go.cr/" },
  { clave: "asamblea", nombre: "Diputaciones, leyes y vetos", pagina: "/asamblea", origen: "Asamblea Legislativa", url: "https://www.asamblea.go.cr/" },
  { clave: "votaciones", nombre: "Asistencia y votaciones", pagina: "/asamblea/votaciones", origen: "Actas del Plenario, Asamblea Legislativa", url: "https://consultassil3.asamblea.go.cr/frmConsultaActasPlenario.aspx" },
  { clave: "gabinete", nombre: "Gabinete", pagina: "/gobierno", origen: "Wikipedia, con referencias a La Gaceta", url: "https://es.wikipedia.org/wiki/Anexo:Gabinete_de_Laura_Fern%C3%A1ndez_Delgado" },
  { clave: "economia", nombre: "Indicadores anuales", pagina: "/economia", origen: "Banco Mundial", url: "https://data.worldbank.org/country/costa-rica" },
  { clave: "tipo-cambio", nombre: "Tipo de cambio", pagina: "/economia#colon", origen: "Ministerio de Hacienda", url: "https://api.hacienda.go.cr/indicadores/tc" },
];

/** Every dataset with its source, last update and download. */
export function ListaFuentes({ estado }: { estado: Fuente[] }) {
  return (
    <ul className="border-t border-tinta">
      {FUENTES.map((f) => {
        const e = estado.find((x) => x.clave === f.clave);
        return (
          <li key={f.clave} className="grid gap-x-8 gap-y-1 border-b border-linea py-4 md:grid-cols-[1fr_1fr_14rem_8rem]">
            <Link href={f.pagina} className="enlace font-semibold">
              {f.nombre}
            </Link>
            <a href={f.url} className="enlace text-sm">
              {f.origen}
            </a>
            <p className="text-sm">
              {e?.actualizado ? `Actualizado el ${fecha(dia(e.actualizado))}` : "Sin actualizar"}
              {e?.error && <span className="block font-semibold text-rojo">Falló la última consulta</span>}
            </p>
            <a href={`/descargas/${f.clave === "tipo-cambio" ? "economia" : f.clave}.json`} download className="enlace text-sm md:text-right">
              Descargar JSON
            </a>
          </li>
        );
      })}
    </ul>
  );
}
