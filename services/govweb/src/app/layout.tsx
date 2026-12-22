import type { Metadata } from "next";
import { Archivo } from "next/font/google";
import { Barra } from "@/components/Barra";
import { api } from "@/lib/api";
import { dia, fecha } from "@/lib/formato";
import "./globals.css";

const archivo = Archivo({ subsets: ["latin", "latin-ext"], axes: ["wdth"], variable: "--font-archivo" });

export const metadata: Metadata = {
  metadataBase: new URL("https://cr-gov.conocimiento.workers.dev"),
  title: { default: "GobiernoCR: en qué gasta y qué hace el Estado", template: "%s | GobiernoCR" },
  description: "Presupuesto, contrataciones, Asamblea y gabinete de Costa Rica con datos oficiales que se actualizan dos veces por semana.",
  openGraph: { locale: "es_CR", type: "website", siteName: "GobiernoCR" },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [compras, fuentes] = await Promise.all([api.compras(), api.fuentes()]);
  const actualizado = fuentes.find((f) => f.clave === "compras")?.actualizado;
  return (
    <html lang="es-CR" className={archivo.variable}>
      <body className="flex min-h-screen flex-col font-sans leading-relaxed">
        <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:bg-white focus:p-3">
          Ir al contenido
        </a>
        <Barra />
        <main id="contenido" className="flex-1">
          {children}
        </main>
        <footer className="mt-10 bg-tinta text-white/80">
          <div className="ancho grid gap-6 py-10 md:grid-cols-2">
            <p>
              GobiernoCR es un proyecto ciudadano y de código abierto. No pertenece al Gobierno de Costa Rica ni a ningún partido.
            </p>
            <p className="md:text-right">
              {actualizado && <>Última actualización: {fecha(dia(actualizado))}. </>}
              Contratos hasta el {fecha(compras.ultima_adjudicacion)}.
              <br />
              <a href="https://github.com/tatosf/cr-gov" className="underline underline-offset-3">
                Código en GitHub
              </a>
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
