import { Aviso } from "@inarimex/ui";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { limpiarBorradores, primerBorrador } from "./borrador";

/** Dónde se escribe cada borrador. */
const RUTA_DE: Record<string, string> = {
  datos: "/candidato/cv/datos",
  experiencia: "/candidato/cv/experiencia",
  estudios: "/candidato/cv/formacion",
  cursos: "/candidato/cv/formacion",
  puesto: "/candidato/cv/puesto",
};

/** En Mi CV: avisa si en este dispositivo quedó algo escrito que no se guardó (RF-92, D-192). */
export function BorradorPendiente({ cuenta }: { cuenta: string }) {
  const [ruta, setRuta] = useState<string | null>(null);
  useEffect(() => {
    limpiarBorradores(cuenta);
    setRuta(RUTA_DE[primerBorrador(cuenta, Object.keys(RUTA_DE)) ?? ""] ?? null);
  }, [cuenta]);
  if (!ruta) return null;
  return (
    <Aviso tono="atencion" titulo="Escribiste algo que no se guardó">
      <Link
        to={ruta}
        className="inline-flex min-h-11 items-center text-sky-600 underline underline-offset-4"
      >
        Seguir donde me quedé
      </Link>
    </Aviso>
  );
}
