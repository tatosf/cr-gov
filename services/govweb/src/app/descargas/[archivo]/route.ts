import { api } from "@/lib/api";

export const dynamic = "force-static";
export const dynamicParams = false;

const ARCHIVOS: Record<string, () => Promise<unknown>> = {
  "compras.json": api.compras,
  "asamblea.json": api.asamblea,
  "gabinete.json": api.gobierno,
  "economia.json": api.economia,
  "presupuesto.json": api.presupuesto,
};

export function generateStaticParams() {
  return Object.keys(ARCHIVOS).map((archivo) => ({ archivo }));
}

export async function GET(_: Request, { params }: { params: Promise<{ archivo: string }> }) {
  return Response.json(await ARCHIVOS[(await params).archivo]());
}
