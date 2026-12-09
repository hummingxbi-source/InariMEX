import { definirRegla } from "../../nucleo";

/**
 * Reglas de permisos de la Parte B (ADR-013). La empresa de quien pide sale siempre de la sesión
 * (empresa_miembros con auth.uid()); ninguna ruta recibe el id de la empresa del navegador.
 * RLS repite la protección en la base.
 */
export const reglasEmpresa = {
  /** Ver y editar el perfil de su empresa y sus vacantes. */
  miEmpresa: definirRegla("empresa.mi_empresa", (u) => u.rol === "empresa"),
  /** Leer vacantes publicadas y vigentes (para "Vacantes para ti" de A). */
  verVacantesPublicadas: definirRegla(
    "empresa.ver_vacantes_publicadas",
    (u) => u.rol === "candidato",
  ),
};
