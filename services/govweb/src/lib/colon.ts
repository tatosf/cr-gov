import type { Punto } from "@cr-gov/api-client";

/** Dollars needed to pay an amount in colones each year. */
export const enDolares = (colones: number, tipoCambio: Punto[]): Punto[] =>
  tipoCambio.map(({ anio, valor }) => ({ anio, valor: Math.round(colones / valor) }));

/** Price level against the United States (= 100): purchasing power parity over the market exchange rate. */
export function nivelDePrecios(paridad: Punto[], tipoCambio: Punto[]): Punto[] {
  const mercado = new Map(tipoCambio.map((p) => [p.anio, p.valor]));
  return paridad.flatMap(({ anio, valor }) => {
    const tc = mercado.get(anio);
    return tc ? [{ anio, valor: (valor / tc) * 100 }] : [];
  });
}
