import { definirRegla, reglasBase } from "../../nucleo";

/** Reglas de permisos de la Parte C (ADR-013). RLS repite la protección en la base. */
export const reglasPlataforma = {
  /** Todo el panel: administrador con segundo factor en esta sesión. */
  panel: reglasBase.esAdmin,
  /** Qué correos quiere recibir. Un administrador no tiene correos que apagar. */
  misAvisos: definirRegla(
    "plataforma.mis_avisos",
    (u) => u.rol === "candidato" || u.rol === "empresa",
  ),
  /** Solo la pantalla del segundo factor: entró con su contraseña y le falta el código. */
  segundoFactor: definirRegla("plataforma.segundo_factor", (u) => u.rol === "admin"),
};
