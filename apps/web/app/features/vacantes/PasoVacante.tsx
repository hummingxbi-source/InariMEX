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
  descripcion,
  children,
}: {
  empresa: string;
  paso: ClavePasoVacante;
  id: string | null;
  descripcion?: ReactNode;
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
          : { a: "/empresa/vacantes", texto: "Vacantes" }
      }
      avance={{
        nombre: "Pasos para publicar la vacante",
        pasos: PASOS_PUBLICAR.map((p) => p.titulo),
        actual: indice,
      }}
    >
      {children}
    </MarcoEmpresa>
  );
}
