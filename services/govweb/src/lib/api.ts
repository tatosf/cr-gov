import { createClient } from "@cr-gov/api-client";

// Next.js keeps responses between builds and would publish old data. A header that changes makes it ask again.
const cliente = createClient(process.env.API_URL ?? "http://127.0.0.1:8000", { "x-build": process.env.BUILD_ID ?? "dev" });

// The whole site is generated at build time, so each response is requested once per process. Development always asks again.
function una<T>(pedir: () => Promise<T>): () => Promise<T> {
  let guardada: Promise<T> | undefined;
  return () => (process.env.NODE_ENV === "production" ? (guardada ??= pedir()) : pedir());
}

export const api = {
  ...cliente,
  compras: una(cliente.compras),
  asamblea: una(cliente.asamblea),
  semanas: una(() => cliente.semanas("2026-05-01")),
  votaciones: una(cliente.votaciones),
  presupuesto: una(cliente.presupuesto),
  fuentes: una(cliente.fuentes),
};
