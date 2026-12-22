import assert from "node:assert/strict";
import { test } from "node:test";
import { coincidencias, resumir, sesionesDe } from "./votos.ts";

const sesion = (numero: number, asistencia: string) => ({ id: String(numero), tipo: "Ordinaria", numero, fecha: `2026-05-0${numero}`, asistencia });
const voto = (s: number, votos: string) => ({ sesion: String(s), orden: 1, propuesta: "x", expediente: null, resultado: null, anuncio: null, votos });
// Ana is always there, Beto left after session 2, Carla arrived in session 3 and missed the 4th.
const v = {
  diputados: ["ana", "beto", "carla"],
  sesiones: [sesion(4, "PAA"), sesion(3, "PAP"), sesion(2, "PVA"), sesion(1, "PPA")],
  votaciones: [voto(4, "FAA"), voto(3, "CAN"), voto(2, "XCX"), voto(1, "FAA")],
  expedientes: {},
};

test("sessions before arriving or after leaving are not absences", () => {
  assert.deepEqual(sesionesDe(v.sesiones, 1, false).map((s) => s.numero), [2, 1]);
  assert.deepEqual(sesionesDe(v.sesiones, 2, true).map((s) => s.numero), [4, 3]);
});

test("summary counts someone who voted as present", () => {
  assert.deepEqual(resumir(v, "ana", true), { sesiones: 4, presente: 4, favor: 2, contra: 1, noVoto: 0, noAparece: 0 });
  assert.deepEqual(resumir(v, "beto", false), { sesiones: 2, presente: 2, favor: 0, contra: 1, noVoto: 0, noAparece: 1 });
  assert.deepEqual(resumir(v, "carla", true), { sesiones: 2, presente: 1, favor: 0, contra: 0, noVoto: 1, noAparece: 1 });
});

test("matches only count votes for or against", () => {
  const votos = new Map([["a", "FC"], ["b", "CN"], ["c", "FA"]]);
  assert.deepEqual(coincidencias({ a: "F", b: "F", c: "F" }, votos, 0), { iguales: 2, total: 3 });
  assert.deepEqual(coincidencias({ a: "F", b: "F", c: "F", vieja: "C" }, votos, 1), { iguales: 0, total: 1 });
});
