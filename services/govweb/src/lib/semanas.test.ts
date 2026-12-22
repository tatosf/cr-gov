import assert from "node:assert/strict";
import { test } from "node:test";
import { fecha } from "./formato.ts";
import { lunes, porSemana, rango } from "./semanas.ts";

test("weeks go from Monday to Sunday", () => {
  assert.equal(lunes("2026-12-14"), "2026-12-14");
  assert.equal(lunes("2026-12-20"), "2026-12-14");
  assert.equal(lunes("2027-01-01"), "2026-12-28");
});

test("week range is written once per month and year", () => {
  const de = (inicio: string, fin: string) => rango({ inicio, fin }, fecha);
  assert.equal(de("2026-12-14", "2026-12-20"), "14 al 20 de diciembre de 2026");
  assert.equal(de("2026-09-28", "2026-10-04"), "28 de setiembre al 4 de octubre de 2026");
  assert.equal(de("2026-12-28", "2027-01-03"), "28 de diciembre de 2026 al 3 de enero de 2027");
});

test("each vote falls once in its week, as a debate or as a motion", () => {
  const voto = (sesion: string, propuesta: string, expediente: string | null) => ({ sesion, orden: 1, propuesta, expediente, resultado: null, anuncio: null, votos: "F" });
  const v = {
    diputados: ["ana"],
    sesiones: ["2026-12-15", "2026-12-08"].map((f, i) => ({ id: String(i), tipo: "Ordinaria", numero: i, fecha: f, asistencia: "P" })),
    votaciones: [voto("0", "SEGUNDO DEBATE EXP 25864", "25.864"), voto("0", "REVISION SEGUNDO DEBATE EXP 25864", "25.864"), voto("1", "MOCION ORDEN", null)],
    expedientes: {},
  };
  const semanas = porSemana(v, [{ inicio: "2026-11-30", contratos: 1, monto: 5, mayores: [] }]);
  assert.deepEqual(
    semanas.map((s) => [s.inicio, s.debates.length, s.mociones.flatMap((m) => m.votaciones).length, s.compras?.monto]),
    [
      ["2026-12-14", 1, 1, undefined],
      ["2026-12-07", 0, 1, undefined],
      ["2026-11-30", 0, 0, 5],
    ],
  );
});
