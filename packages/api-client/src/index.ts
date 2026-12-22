import type { components, operations } from "./schema";

type Schemas = components["schemas"];
export type Asamblea = Schemas["Asamblea"];
export type Compras = Schemas["Compras"];
export type Contrato = Schemas["Contrato"];
export type Contratos = Schemas["Contratos"];
export type Economia = Schemas["Economia"];
export type Fuente = Schemas["Fuente"];
export type Institucion = Schemas["Institucion"];
export type Jerarca = Schemas["Jerarca"];
export type Presupuesto = Schemas["Presupuesto"];
export type Punto = Schemas["Punto"];
export type SemanaCompras = Schemas["SemanaCompras"];
export type Votaciones = Schemas["Votaciones"];
export type FiltroContratos = NonNullable<operations["contratos_compras_contratos_get"]["parameters"]["query"]>;

export class ApiError extends Error {}

/** Typed client for services/govend. */
export function createClient(baseUrl: string, headers: Record<string, string> = {}) {
  async function request(path: string, query: object = {}): Promise<Response> {
    const url = new URL(path, baseUrl);
    for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
    const res = await fetch(url, { headers });
    if (!res.ok) throw new ApiError(`HTTP ${res.status} from ${url}`);
    return res;
  }
  const get = async <T>(path: string, query?: object) => (await (await request(path, query)).json()) as T;
  return {
    compras: () => get<Compras>("/compras"),
    contratos: (filtro: FiltroContratos = {}) => get<Contratos>("/compras/contratos", filtro),
    institucion: (slug: string) => get<Institucion>(`/compras/instituciones/${slug}`),
    semanas: (desde: string) => get<SemanaCompras[]>("/compras/semanas", { desde }),
    asamblea: () => get<Asamblea>("/asamblea"),
    votaciones: () => get<Votaciones>("/asamblea/votaciones"),
    gobierno: () => get<Jerarca[]>("/gobierno"),
    economia: () => get<Economia>("/economia"),
    presupuesto: () => get<Presupuesto>("/presupuesto"),
    fuentes: () => get<Fuente[]>("/fuentes"),
  };
}
