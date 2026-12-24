import type { RepositorioCvAbiertos } from "../repositorios/cv-abiertos";
import type { CvAbierto } from "../tipos";

/**
 * Registro de quién abrió qué CV (EMPRESA-CIERRE 4.4, regla 11). El permiso (solo el dueño) lo cuida
 * la base. Pide una página más de la cuenta para saber si hay siguiente, sin un conteo aparte.
 */
export type DependenciasCvAbiertos = { repo: RepositorioCvAbiertos };

export const POR_PAGINA = 30;

export function crearServicioCvAbiertos({ repo }: DependenciasCvAbiertos) {
  return {
    /** La página pedida (desde 0) y si hay una siguiente. Vacío si no eres dueño. */
    async listar(pagina = 0): Promise<{ cvs: CvAbierto[]; hayMas: boolean }> {
      const limpia = Number.isInteger(pagina) && pagina > 0 ? pagina : 0;
      const cvs = await repo.listar(limpia);
      // La base trae 30; si vienen 30 justas puede haber más. Es una pista, no una garantía.
      return { cvs, hayMas: cvs.length === POR_PAGINA };
    },
  };
}

export type ServicioCvAbiertos = ReturnType<typeof crearServicioCvAbiertos>;
