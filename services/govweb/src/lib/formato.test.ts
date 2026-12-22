import assert from "node:assert/strict";
import { test } from "node:test";
import { colones, csv, dia, fecha, normal, titulo } from "./formato.ts";
import { porAnio } from "./nombres.ts";

test("amounts use the Spanish long scale", () => {
  assert.equal(colones(12_419_475_586_450), "₡12,42\u00a0billones");
  assert.equal(colones(445_000_000_000), "₡445 mil millones");
  assert.equal(colones(3_200_000), "₡3,2 millones");
  assert.equal(colones(950), "₡950");
});

test("dates are written in Costa Rican time", () => {
  assert.equal(dia("2026-12-22T03:00:00Z"), "2026-12-21");
  assert.equal(fecha("2026-11-09"), "9 de noviembre de 2026");
  assert.equal(fecha("2026-11"), "noviembre de 2026");
});

test("CSV quotes separators and never starts a cell with a formula", () => {
  assert.equal(csv([{ a: '=1+1', b: 'tubo de 3", largo', c: 5 }]), '\ufeffa,b,c\n\'=1+1,"tubo de 3"", largo",5\n');
});

test("search ignores accents and case", () => assert.equal(normal("Energía ELÉCTRICA"), "energia electrica"));

test("months add up by year", () => {
  const meses = ["2025-12", "2026-01", "2026-02"].map((mes, i) => ({ mes, monto: i + 1, lineas: 5 }));
  assert.deepEqual(porAnio(meses), [{ anio: "2025", monto: 1 }, { anio: "2026", monto: 5 }]);
});

test("bill titles stop shouting and keep proper names", () => {
  assert.equal(titulo("REFORMA A LA LEY DE JAPDEVA EN LA REPÚBLICA DE COSTA RICA."), "Reforma a la ley de JAPDEVA en la República de Costa Rica");
  assert.equal(titulo("LEY PARA INSPECCIONES"), "Ley para inspecciones", "INS is only an acronym as a whole word");
});
