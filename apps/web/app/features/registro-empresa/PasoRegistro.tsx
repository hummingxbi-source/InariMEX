import type { ReactNode } from "react";
import { MarcoEmpresa } from "../vacantes/MarcoEmpresa";

// Pasos del registro de empresa (RF-110). El último solo existe para quien se registró con un correo
// genérico (RF-96).
const PASOS = [
  { clave: "sucursales", titulo: "¿Para cuántas sucursales vas a contratar?", corto: "Sucursales" },
  { clave: "empresa", titulo: "Tu empresa", corto: "Tu empresa" },
  { clave: "fiscales", titulo: "Datos fiscales", corto: "Datos fiscales" },
  { clave: "domicilio", titulo: "Domicilio", corto: "Domicilio" },
  { clave: "identificacion", titulo: "Confirma quién eres", corto: "Confirma quién eres" },
] as const;

export type ClavePasoRegistro = (typeof PASOS)[number]["clave"];

/** Pantalla de un paso del registro. */
export function PasoRegistro({
  empresa,
  paso,
  conIdentificacion,
  titulo,
  regresar,
  descripcion,
  children,
}: {
  empresa?: string | undefined;
  paso: ClavePasoRegistro;
  conIdentificacion: boolean;
  titulo?: string;
  regresar?: string;
  descripcion: ReactNode;
  children: ReactNode;
}) {
  const pasos = conIdentificacion ? PASOS : PASOS.slice(0, -1);
  const indice = pasos.findIndex((p) => p.clave === paso);
  return (
    <MarcoEmpresa
      empresa={empresa}
      titulo={titulo ?? pasos[indice]?.titulo}
      detalle={descripcion}
      regresar={regresar ? { a: regresar, texto: "Regresar" } : undefined}
      nombrePasos="Pasos del registro"
      pasos={pasos.map((p, i) => ({
        clave: p.clave,
        titulo: p.corto,
        estado: i < indice ? "hecho" : i === indice ? "actual" : "pendiente",
      }))}
    >
      {children}
    </MarcoEmpresa>
  );
}
