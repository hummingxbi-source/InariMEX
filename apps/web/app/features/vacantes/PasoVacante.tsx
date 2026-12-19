import type { ReactNode } from "react";
import { MarcoEmpresa } from "./MarcoEmpresa";
import { type ClavePasoVacante, PASOS_PUBLICAR, rutaPaso } from "./textos";

const TITULOS: Record<ClavePasoVacante, string> = {
  puesto: "¿A quién buscas?",
  condiciones: "Lo que ofreces",
  requisitos: "Lo que pides",
  revisar: "Revisar y publicar",
};

/**
 * Pantalla de un paso de "Publicar vacante" (RF-20). `id` es nulo mientras la vacante no existe
 * (paso 1 de una nueva).
 */
export function PasoVacante({
  empresa,
  paso,
  id,
  completos,
  descripcion,
  junto,
  children,
}: {
  empresa: string;
  paso: ClavePasoVacante;
  id: string | null;
  completos: Partial<Record<ClavePasoVacante, boolean>>;
  descripcion: ReactNode;
  junto?: ReactNode;
  children: ReactNode;
}) {
  const indice = PASOS_PUBLICAR.findIndex((p) => p.clave === paso);
  const anterior = PASOS_PUBLICAR[indice - 1];
  return (
    <MarcoEmpresa
      empresa={empresa}
      titulo={TITULOS[paso]}
      detalle={descripcion}
      regresar={
        anterior && id
          ? { a: rutaPaso(id, anterior.clave), texto: anterior.titulo }
          : { a: "/empresa", texto: "Mis vacantes" }
      }
      nombrePasos="Pasos para publicar la vacante"
      pasos={PASOS_PUBLICAR.map((p, i) => ({
        clave: p.clave,
        titulo: p.titulo,
        estado: i === indice ? "actual" : i < indice && completos[p.clave] ? "hecho" : "pendiente",
        a: id && i !== indice && completos[p.clave] ? rutaPaso(id, p.clave) : undefined,
      }))}
      junto={junto}
    >
      {children}
    </MarcoEmpresa>
  );
}
