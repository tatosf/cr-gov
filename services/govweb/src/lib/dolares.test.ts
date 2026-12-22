import assert from "node:assert/strict";
import { test } from "node:test";
import { datoEn, flujos, pilas, valorEn } from "./dolares.ts";

const serie = (valor: number) => [
  { anio: 2009, valor: 1 },
  { anio: 2025, valor },
];

test("tourism and other services add up to the exported services", () => {
  const e = Object.fromEntries(["exporta_bienes", "inversion_extranjera", "remesas", "renta_recibida", "importa_bienes", "importa_servicios", "renta_pagada"].map((k) => [k, serie(5)]));
  const lista = flujos({ ...e, exporta_servicios: serie(18_000), viajes: serie(30) });
  const de = (clave: string) => valorEn(lista.find((f) => f.clave === clave)!, 2025)!;
  assert.equal(de("turismo"), 5_400);
  assert.equal(de("turismo") + de("exporta-servicios"), 18_000);
  assert.ok(lista.every((f) => f.puntos.every((p) => p.anio >= 2010)));
  assert.equal(valorEn(lista[0], 2026), undefined);
});

test("a year without an average uses the latest exchange rate, with its date", () => {
  const e = { colones_por_dolar: serie(500), precios: serie(143), paridad: serie(300) };
  const [cambio, millon, precios, nivel] = pilas(e, { fecha: "2026-12-22", compra: 400 });
  assert.deepEqual(datoEn(cambio, 2026), { anio: 2026, valor: 400, fecha: "2026-12-22" });
  assert.equal(valorEn(millon, 2026), 2_500);
  assert.equal(valorEn(precios, 2026), undefined);
  assert.equal(valorEn(nivel, 2026), undefined);
  assert.deepEqual(datoEn(pilas(e, { fecha: "2025-12-22", compra: 400 })[0], 2025), { anio: 2025, valor: 500 });
});
