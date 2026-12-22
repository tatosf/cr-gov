import type { Metadata } from "next";
import Link from "next/link";
import { FuenteActas } from "@/components/FuenteActas";
import { Encabezado, Nota, Seccion } from "@/components/ui";
import { api } from "@/lib/api";
import { fecha } from "@/lib/formato";
import { ASISTENCIA, nombreSesion, sesionesDe } from "@/lib/votos";

export const metadata: Metadata = {
  title: "Asistencia al Plenario",
  description: "Asistencia de cada diputación a las sesiones del Plenario, por mes y por sesión, desde mayo de 2026.",
};

export default async function PaginaAsistencia() {
  const [{ diputados }, v] = await Promise.all([api.asamblea(), api.votaciones()]);
  const meses = [...new Set(v.sesiones.map((s) => s.fecha.slice(0, 7)))].sort();
  const porSlug = new Map(diputados.map((d) => [d.slug, d]));
  return (
    <>
      <Encabezado titulo="Asistencia al Plenario">
        <p>
          {v.sesiones.length} sesiones, del {fecha(v.sesiones.at(-1)!.fecha)} al {fecha(v.sesiones[0].fecha)}.
        </p>
      </Encabezado>
      <Seccion titulo="Por mes" intro={<p>Sesiones con asistencia y total de sesiones de cada mes.</p>}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[56rem] text-left text-sm">
            <thead>
              <tr className="border-b border-tinta">
                <th scope="col" className="sticky left-0 bg-white py-2 pr-4">Diputación</th>
                {meses.map((m) => (
                  <th key={m} scope="col" className="py-2 pl-3 text-right whitespace-nowrap">
                    {fecha(m, true)}
                  </th>
                ))}
                <th scope="col" className="py-2 pl-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {diputados.map((d) => {
                const i = v.diputados.indexOf(d.slug);
                const suyas = sesionesDe(v.sesiones, i, d.activo);
                const de = (ss: typeof suyas) => (ss.length ? `${ss.filter((s) => s.asistencia[i] !== "A").length} de ${ss.length}` : "");
                return (
                  <tr key={d.slug} className="border-b border-linea">
                    <th scope="row" className="sticky left-0 max-w-40 bg-white py-2 pr-4 font-semibold sm:max-w-none">
                      <Link href={`/asamblea/${d.slug}`} className="enlace">
                        {d.nombre}
                      </Link>
                    </th>
                    {meses.map((m) => (
                      <td key={m} className="py-2 pl-3 text-right whitespace-nowrap">
                        {de(suyas.filter((s) => s.fecha.startsWith(m)))}
                      </td>
                    ))}
                    <td className="py-2 pl-3 text-right font-semibold whitespace-nowrap">{de(suyas)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Seccion>
      <Seccion titulo="Por sesión">
        <ul className="border-t border-tinta">
          {v.sesiones.map((s) => {
            const grupo = (letra: string) => v.diputados.filter((_, i) => s.asistencia[i] === letra);
            return (
              <li key={s.id} className="border-b border-linea">
                <details>
                  <summary className="cursor-pointer py-3">
                    <span className="font-semibold">{fecha(s.fecha)}</span>
                    <span className="text-gris">
                      {" · "}
                      {nombreSesion(s)}
                      {" · "}
                      {grupo("P").length} presentes
                    </span>
                  </summary>
                  {["A", "V"].map(
                    (letra) =>
                      grupo(letra).length > 0 && (
                        <p key={letra} className="max-w-3xl pb-4 text-sm">
                          <strong>
                            {ASISTENCIA[letra]} ({grupo(letra).length}):
                          </strong>{" "}
                          {grupo(letra)
                            .map((x) => porSlug.get(x)!.nombre)
                            .join(", ")}
                          .
                        </p>
                      ),
                  )}
                </details>
              </li>
            );
          })}
        </ul>
        <NotaAsistencia />
        <FuenteActas csv="asistencia" />
      </Seccion>
    </>
  );
}

function NotaAsistencia() {
  return (
    <Nota>
      La asistencia es la lista “Diputados presentes” de cada acta. El acta no dice por qué falta alguien: puede ser un permiso, una incapacidad, una gira oficial u otro motivo. Quien votó en una sesión cuenta
      como presente aunque el acta no lo incluya en esa lista.
    </Nota>
  );
}
