import type { Punto } from "@cr-gov/api-client";
import { enDolares, nivelDePrecios } from "./colon.ts";

/** Each container in the port is worth this many dollars. */
export const CONTENEDOR = 250_000_000;

/** A year. With a date, it is one reading of that day and not the average of the year. */
export interface Dato extends Punto {
  fecha?: string;
}
export interface Serie {
  clave: string;
  nombre: string;
  nota: string;
  puntos: Dato[];
}
export interface Flujo extends Serie {
  sentido: "entra" | "sale";
}
export interface Pila extends Serie {
  /** What each piece of the stack is worth. */
  pieza: number;
  forma: "moneda" | "caja";
  unidad: "₡" | "$" | "";
  leyenda: string;
}

type Indicadores = Record<string, Punto[]>;
const DESDE = 2010;
const recientes = (puntos: Punto[]) => puntos.filter((p) => p.anio >= DESDE);

/** Money that comes from abroad and goes abroad, by origin. Travel is part of services, so it is taken out of them. */
export function flujos(e: Indicadores): Flujo[] {
  const servicios = new Map(e.exporta_servicios.map((p) => [p.anio, p.valor]));
  const parte = (de: (porcentaje: number) => number) =>
    e.viajes.flatMap(({ anio, valor }) => (servicios.has(anio) ? [{ anio, valor: (servicios.get(anio)! * de(valor)) / 100 }] : []));
  const lista: Flujo[] = [
    { clave: "exporta-bienes", sentido: "entra", nombre: "Exportación de bienes", nota: "Productos vendidos al exterior.", puntos: e.exporta_bienes },
    { clave: "turismo", sentido: "entra", nombre: "Turismo", nota: "Gasto en el país de viajeros del exterior.", puntos: parte((p) => p) },
    { clave: "exporta-servicios", sentido: "entra", nombre: "Otros servicios", nota: "Servicios vendidos al exterior, sin viajes: empresariales, informática, transporte y otros.", puntos: parte((p) => 100 - p) },
    { clave: "inversion", sentido: "entra", nombre: "Inversión extranjera directa", nota: "Entrada neta de capital de inversionistas del exterior en empresas del país.", puntos: e.inversion_extranjera },
    { clave: "remesas", sentido: "entra", nombre: "Remesas", nota: "Envíos de personas en el exterior y remuneración de trabajadores.", puntos: e.remesas },
    { clave: "renta-recibida", sentido: "entra", nombre: "Rentas recibidas", nota: "Utilidades, intereses y salarios que se reciben del exterior.", puntos: e.renta_recibida },
    { clave: "importa-bienes", sentido: "sale", nombre: "Importación de bienes", nota: "Productos comprados en el exterior.", puntos: e.importa_bienes },
    { clave: "importa-servicios", sentido: "sale", nombre: "Importación de servicios", nota: "Servicios comprados en el exterior.", puntos: e.importa_servicios },
    { clave: "renta-pagada", sentido: "sale", nombre: "Rentas pagadas", nota: "Utilidades, intereses y salarios que se pagan al exterior.", puntos: e.renta_pagada },
  ];
  return lista.map((f) => ({ ...f, puntos: recientes(f.puntos) }));
}

/** The exchange rate and prices, as stacks. While a year has no average yet, the exchange rate uses the latest reading, with its date. */
export function pilas(e: Indicadores, hoy: { fecha: string; compra: number }): Pila[] {
  const anio = Number(hoy.fecha.slice(0, 4));
  const conHoy = (puntos: Punto[], valor: number): Dato[] => (anio > puntos.at(-1)!.anio ? [...puntos, { anio, valor, fecha: hoy.fecha }] : puntos);
  const lista: Pila[] = [
    { clave: "tipo-cambio", nombre: "Un dólar en colones", nota: "Tipo de cambio promedio del año. Mientras no hay promedio, el de compra más reciente.", leyenda: "1 moneda dorada = ₡50", pieza: 50, forma: "moneda", unidad: "₡", puntos: conHoy(e.colones_por_dolar, hoy.compra) },
    { clave: "millon", nombre: "₡1 millón en dólares", nota: "Dólares necesarios para pagar ₡1 millón, por ejemplo en salarios, al tipo de cambio promedio del año. Mientras no hay promedio, al de compra más reciente.", leyenda: "1 moneda verde = $100", pieza: 100, forma: "moneda", unidad: "$", puntos: conHoy(enDolares(1_000_000, e.colones_por_dolar), Math.round(1_000_000 / hoy.compra)) },
    { clave: "precios", nombre: "Precios al consumidor", nota: "Índice de precios al consumidor, 2010 = 100.", leyenda: "1 caja = 10 puntos", pieza: 10, forma: "caja", unidad: "", puntos: e.precios },
    { clave: "nivel", nombre: "Precios frente a EE. UU.", nota: "Nivel de precios, Estados Unidos = 100: paridad de poder adquisitivo entre tipo de cambio.", leyenda: "1 caja = 10 puntos", pieza: 10, forma: "caja", unidad: "", puntos: nivelDePrecios(e.paridad, e.colones_por_dolar) },
  ];
  return lista.map((p) => ({ ...p, puntos: recientes(p.puntos) }));
}

export const datoEn = (s: Serie, anio: number) => s.puntos.find((p) => p.anio === anio);
export const valorEn = (s: Serie, anio: number) => datoEn(s, anio)?.valor;
