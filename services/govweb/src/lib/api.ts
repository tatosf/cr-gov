import { createClient } from "@cr-gov/api-client";

const cliente = createClient(process.env.API_URL ?? "http://127.0.0.1:8000");

// El sitio se genera completo al compilar: cada respuesta se pide una sola vez por proceso.
// En desarrollo se vuelve a pedir siempre.
function una<T>(pedir: () => Promise<T>): () => Promise<T> {
  let guardada: Promise<T> | undefined;
  return () => (process.env.NODE_ENV === "production" ? (guardada ??= pedir()) : pedir());
}

export const api = {
  ...cliente,
  compras: una(cliente.compras),
  asamblea: una(cliente.asamblea),
  presupuesto: una(cliente.presupuesto),
  fuentes: una(cliente.fuentes),
};
