import { useSyncExternalStore } from "react";

export type MisVotos = Record<string, "F" | "C">;

const CLAVE = "mis-votos";
const VACIO: MisVotos = {};
let texto: string | null = null;
let votos = VACIO;
const oyentes = new Set<() => void>();

function leer(): MisVotos {
  try {
    const guardado = localStorage.getItem(CLAVE);
    if (guardado !== texto) {
      texto = guardado;
      votos = guardado ? JSON.parse(guardado) : VACIO;
    }
  } catch {
    // Storage is blocked or damaged: the votes last until the page closes.
  }
  return votos;
}

function suscribir(avisar: () => void) {
  oyentes.add(avisar);
  window.addEventListener("storage", avisar);
  return () => {
    oyentes.delete(avisar);
    window.removeEventListener("storage", avisar);
  };
}

function guardar(nuevos: MisVotos) {
  votos = nuevos;
  try {
    texto = JSON.stringify(nuevos);
    localStorage.setItem(CLAVE, texto);
  } catch {
    texto = null;
  }
  oyentes.forEach((avisar) => avisar());
}

export const votar = (id: string, voto: "F" | "C") => guardar({ ...leer(), [id]: voto });
export const borrar = () => guardar(VACIO);

/** The visitor's votes. They stay in their browser and are never sent anywhere. */
export const useMisVotos = () => useSyncExternalStore(suscribir, leer, () => VACIO);
