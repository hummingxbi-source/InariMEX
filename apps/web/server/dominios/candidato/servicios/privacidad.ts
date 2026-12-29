import { EntradaInvalida, NoEncontrado } from "../../../nucleo";
import type { RepositorioPrivacidad } from "../repositorios/privacidad";

/** Con una letra saldría cualquiera. La base repite el mínimo. */
export const LETRAS_PARA_BUSCAR = 2;

/**
 * Quién ve su CV (D-048, D-190): a qué empresas se los oculta, cuántas lo abrieron y si sigue buscando.
 * Ocultarlo vale para la base de talentos; donde se postula sí lo ven (RN-05).
 */
export function crearServicioPrivacidad({ repo }: { repo: RepositorioPrivacidad }) {
  return {
    ocultas: () => repo.ocultas(),
    cuantasLoVieron: () => repo.cuantasLoVieron(),
    pregunta: () => repo.pregunta(),

    /** null si todavía no busca; vacío si no hay ninguna con ese nombre. */
    async buscarEmpresas(texto: string) {
      if (texto.length < LETRAS_PARA_BUSCAR) return null;
      return repo.buscarEmpresas(texto);
    },

    async ocultarA(empresaId: string) {
      const resultado = await repo.ocultarA(empresaId);
      if (resultado === "no_existe") throw new NoEncontrado();
      if (resultado === "demasiadas") {
        throw new EntradaInvalida({
          formulario: "Puedes ocultar tu CV a 30 empresas. Quita una para agregar otra.",
        });
      }
    },

    mostrarA: (empresaId: string) => repo.mostrarA(empresaId),
    responderSiBusca: (sigue: boolean) => repo.responderSiBusca(sigue),
  };
}
