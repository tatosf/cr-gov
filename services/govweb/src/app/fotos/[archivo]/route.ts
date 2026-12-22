import { api } from "@/lib/api";

export const dynamic = "force-static";
export const dynamicParams = false;

export async function generateStaticParams() {
  return (await api.asamblea()).diputados.filter((d) => d.tiene_foto).map((d) => ({ archivo: `${d.slug}.webp` }));
}

export async function GET(_: Request, { params }: { params: Promise<{ archivo: string }> }) {
  const foto = await api.foto((await params).archivo.replace(/\.webp$/, ""));
  return new Response(foto, { headers: { "Content-Type": "image/webp" } });
}
