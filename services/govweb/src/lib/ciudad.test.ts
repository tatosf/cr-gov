import assert from "node:assert/strict";
import { test } from "node:test";
import { altura, barrioDe, corto, CUBO, deAtrasAdelante, lado, trazar } from "./ciudad.ts";

const institucion = (slug: string, nombre: string, ...montos: number[]) => ({ slug, nombre, anios: montos.map((monto, i) => ({ anio: 2023 + i, monto })) });

test("institutions go to the district their name says", () => {
  const casos = {
    "Municipalidad de San José": "municipal",
    "Comité Cantonal de Deportes y Recreaciones de la Municipalidad de Tilarán": "deporte",
    "Instituto Costarricense de Electricidad": "servicios",
    "Caja Costarricense de Seguro Social": "salud",
    "Instituto Nacional de Seguros": "finanzas",
    "Banco de Costa Rica": "finanzas",
    "Asociacion Pro Hospital de Liberia": "comunidad",
    "Ministerio de Educación Publica": "educacion",
    "Tribunal Supremo de Elecciones": "justicia",
    "Consejo Nacional de Vialidad": "transporte",
    "Ministerio de Agricultura y Ganadería": "agro",
    "Museo Histórico Cultural Juan Santamaria": "cultura",
    "Fideicomiso Fondo Social Migratorio JADGME": "justicia",
    "Institución que nadie conoce": "otras",
  };
  for (const [nombre, barrio] of Object.entries(casos)) assert.equal(barrioDe(nombre), barrio, nombre);
});

test("volume is proportional to the amount, whatever the lot", () => {
  for (const monto of [CUBO / 4, CUBO * 3, CUBO * 20, CUBO * 500]) {
    const e = { lado: lado(monto), anios: { 2026: monto } };
    assert.ok(Math.abs(altura(e, "2026") * e.lado ** 2 * CUBO - monto) < 1);
  }
  assert.equal(altura({ lado: 1, anios: {} }, "2026"), 0);
});

test("no two buildings share a tile and none is on a street", () => {
  const nombres = ["Municipalidad de", "Banco", "Museo", "Universidad", "Ministerio de Salud", "Asociación"];
  const ciudad = trazar(Array.from({ length: 200 }, (_, i) => institucion(`i-${i}`, `${nombres[i % 6]} ${i}`, CUBO * ((i * i) % 300), CUBO)));
  const casillas = ciudad.edificios.flatMap((e) => Array.from({ length: e.lado ** 2 }, (_, k) => `${e.x + (k % e.lado)},${e.y + Math.floor(k / e.lado)}`));
  assert.equal(ciudad.edificios.length, 200);
  assert.equal(new Set(casillas).size, casillas.length);
  assert.ok(!ciudad.calles.some((c) => casillas.includes(c)));
  assert.ok(ciudad.edificios.every((e) => e.x > 0 && e.y > 0 && e.x + e.lado < ciudad.ancho && e.y + e.lado < ciudad.alto));
  assert.deepEqual(ciudad.anios, ["2023", "2024"]);
});

test("map labels use the acronym, or the place", () => {
  const siglas = new Map([["instituto costarricense de electricidad", "ICE"]]);
  assert.equal(corto("Instituto Costarricense de Electricidad", siglas), "ICE");
  assert.equal(corto("Municipalidad de San José", siglas), "San José");
  assert.equal(corto("Comité Cantonal de Deportes y Recreación de Belén", siglas), "Belén");
  assert.ok(corto("Fideicomiso de Titularización Inmobiliaria Número Uno", siglas).length <= 30);
});

test("boxes are drawn from back to front whatever their size", () => {
  const grande = { id: "grande", x: 2, y: 2, a: 6, b: 6 };
  const frente = { id: "frente", x: 2, y: 8, a: 1, b: 1 };
  const fondo = { id: "fondo", x: 7, y: 1, a: 1, b: 1 };
  assert.deepEqual(deAtrasAdelante([frente, grande, fondo]).map((c) => c.id), ["fondo", "grande", "frente"]);
});
