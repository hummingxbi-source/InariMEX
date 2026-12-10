import { definirRegla } from "../../nucleo";

/**
 * Reglas de permisos de la Parte A (ADR-013). El dueño del CV es siempre quien tiene la sesión:
 * ninguna ruta recibe el id del candidato del navegador. RLS repite la protección en la base.
 */
export const reglasCandidato = {
  /** Ver y editar su propio CV. */
  miCv: definirRegla("candidato.mi_cv", (u) => u.rol === "candidato"),
  /** Postularse, ver y retirar sus postulaciones (RF-33, RF-36). La base repite la regla. */
  misPostulaciones: definirRegla("candidato.mis_postulaciones", (u) => u.rol === "candidato"),
};
