import assert from "node:assert/strict";
import { test } from "node:test";
import { enDolares, nivelDePrecios } from "./colon.ts";

const tipoCambio = [
  { anio: 2022, valor: 647.14 },
  { anio: 2025, valor: 503.5 },
];

test("a cheaper dollar makes the same salary cost more dollars", () => {
  assert.deepEqual(enDolares(1_000_000, tipoCambio), [
    { anio: 2022, valor: 1545 },
    { anio: 2025, valor: 1986 },
  ]);
});

test("price level needs both series for the year", () => {
  const paridad = [
    { anio: 2021, valor: 334 },
    { anio: 2025, valor: 297.35 },
  ];
  const nivel = nivelDePrecios(paridad, tipoCambio);
  assert.deepEqual(nivel.map((p) => [p.anio, p.valor.toFixed(1)]), [[2025, "59.1"]]);
});
