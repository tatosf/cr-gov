import type { Compras, Presupuesto } from "@cr-gov/api-client";

const PARTIDOS: Record<string, { nombre: string; color: string }> = {
  PPSO: { nombre: "Pueblo Soberano", color: "#0a7d8c" },
  PLN: { nombre: "Liberación Nacional", color: "#1f8a3b" },
  PFA: { nombre: "Frente Amplio", color: "#e0a800" },
  PUSC: { nombre: "Unidad Social Cristiana", color: "#0b3fa8" },
  CAC: { nombre: "Coalición Agenda Ciudadana", color: "#d3222a" },
};
export const partido = (sigla: string) => PARTIDOS[sigla] ?? { nombre: sigla, color: "#6b7280" };

export const personas = (diputados: { slug: string; nombre: string; partido: string }[]) =>
  diputados.map((d) => ({ slug: d.slug, nombre: d.nombre, partido: partido(d.partido).nombre, color: partido(d.partido).color }));

export const sumar = (p: Presupuesto, k: "gastado" | "autorizado" | "aprobado") => p.instituciones.reduce((s, i) => s + i[k], 0);

export function porAnio(meses: Compras["meses"]): { anio: string; monto: number }[] {
  const t: Record<string, number> = {};
  for (const m of meses) t[m.mes.slice(0, 4)] = (t[m.mes.slice(0, 4)] ?? 0) + m.monto;
  return Object.entries(t).map(([anio, monto]) => ({ anio, monto }));
}
