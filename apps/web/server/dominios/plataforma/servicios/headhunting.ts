import type { DatosMoverHeadhunting } from "@inarimex/esquemas";
import { EntradaInvalida, NoEncontrado } from "../../../nucleo";
import type { RepositorioHeadhunting } from "../repositorios/headhunting";
import { ResolucionRechazada } from "../repositorios/verificacion";

export const MENSAJES_HEADHUNTING: Record<string, string> = {
  transicion_invalida: "Alguien ya la movió. Revisa cómo quedó.",
  terna_vacia: "Agrega al menos a una persona antes de mandar la terna.",
};

/** Solicitudes de headhunting en el panel (RF-71). */
export function crearServicioHeadhunting(repo: RepositorioHeadhunting) {
  return {
    lista: () => repo.lista(),

    /** Lo que espera a un administrador, para "Por revisar". */
    async cola() {
      return (await repo.lista()).flatMap((s) =>
        s.espera && s.desde
          ? [{ tipo: s.espera, id: s.id, empresa: s.empresa, detalle: s.puesto, desde: s.desde }]
          : [],
      );
    },

    async ver(id: string) {
      const solicitud = await repo.ver(id);
      if (!solicitud) throw new NoEncontrado();
      return solicitud;
    },

    async mover(id: string, datos: DatosMoverHeadhunting): Promise<void> {
      try {
        await repo.mover(id, datos);
      } catch (error) {
        const mensaje =
          error instanceof ResolucionRechazada ? MENSAJES_HEADHUNTING[error.pista] : undefined;
        throw mensaje ? new EntradaInvalida({ formulario: mensaje }) : error;
      }
    },

    async anotar(id: string, nota: string): Promise<void> {
      await this.ver(id);
      await repo.anotar(id, nota);
    },
  };
}
