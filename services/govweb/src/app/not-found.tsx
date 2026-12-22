import Link from "next/link";
import { Encabezado } from "@/components/ui";

export default function NoEncontrada() {
  return (
    <Encabezado titulo="Esta página no existe">
      <p>
        Puede que la dirección haya cambiado con el rediseño.{" "}
        <Link href="/" className="underline">
          Ir al inicio
        </Link>
      </p>
    </Encabezado>
  );
}
