import type { Metadata } from "next";
import { VistaSemana } from "@/components/VistaSemana";
import { semanas } from "@/lib/debates";
import { fecha } from "@/lib/formato";
import { rango } from "@/lib/semanas";

export const dynamicParams = false;

type Props = { params: Promise<{ inicio: string }> };

export async function generateStaticParams() {
  return (await semanas()).map(({ inicio }) => ({ inicio }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { inicio } = await params;
  const semana = rango((await semanas()).find((s) => s.inicio === inicio)!, fecha);
  return { title: `Semana del ${semana}`, description: `Proyectos votados, asistencia al Plenario y contratos adjudicados del ${semana}.` };
}

export default async function PaginaSemana({ params }: Props) {
  return <VistaSemana inicio={(await params).inicio} />;
}
