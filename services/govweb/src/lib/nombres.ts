import type { Compras, Presupuesto } from "@cr-gov/api-client";

/** Nombres cortos para gráficos, por código de título presupuestario. */
const CORTOS: Record<string, string> = {
  "205": "Seguridad",
  "206": "Hacienda",
  "209": "Obras Públicas",
  "210": "Educación",
  "211": "Salud",
  "212": "Trabajo",
  "214": "Justicia",
  "215": "Vivienda",
  "230": "Deuda pública",
  "231": "Pensiones",
  "301": "Poder Judicial",
};
export const nombreCorto = (i: { codigo: string; nombre: string }) => CORTOS[i.codigo] ?? i.nombre;

const PARTIDOS: Record<string, { nombre: string; color: string }> = {
  PPSO: { nombre: "Pueblo Soberano", color: "#0a7d8c" },
  PLN: { nombre: "Liberación Nacional", color: "#1f8a3b" },
  PFA: { nombre: "Frente Amplio", color: "#e0a800" },
  PUSC: { nombre: "Unidad Social Cristiana", color: "#0b3fa8" },
  CAC: { nombre: "Coalición Agenda Ciudadana", color: "#d3222a" },
};
export const partido = (sigla: string) => PARTIDOS[sigla] ?? { nombre: sigla, color: "#6b7280" };

export function porPartido<T extends { partido: string }>(diputados: T[]) {
  return Object.entries(Object.groupBy(diputados, (d) => d.partido))
    .map(([sigla, d]) => ({ sigla, diputados: d! }))
    .sort((a, b) => b.diputados.length - a.diputados.length);
}

export const sumar = (p: Presupuesto, k: "gastado" | "autorizado" | "aprobado") => p.instituciones.reduce((s, i) => s + i[k], 0);

export function porAnio(meses: Compras["meses"]): { anio: string; monto: number }[] {
  const t: Record<string, number> = {};
  for (const m of meses) t[m.mes.slice(0, 4)] = (t[m.mes.slice(0, 4)] ?? 0) + m.monto;
  return Object.entries(t).map(([anio, monto]) => ({ anio, monto }));
}
