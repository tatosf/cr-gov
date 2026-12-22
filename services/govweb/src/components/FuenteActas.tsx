import { Fuente } from "@/components/ui";

export function FuenteActas({ csv }: { csv: "votaciones" | "asistencia" }) {
  return (
    <>
      <Fuente href="https://consultassil3.asamblea.go.cr/frmConsultaActasPlenario.aspx">Actas del Plenario, Asamblea Legislativa</Fuente>
      <p className="mt-1 text-sm">
        <a href={`/descargas/${csv}.csv`} download className="enlace">
          Descargar {csv === "votaciones" ? "las votaciones" : "la asistencia"} (CSV)
        </a>
      </p>
    </>
  );
}
