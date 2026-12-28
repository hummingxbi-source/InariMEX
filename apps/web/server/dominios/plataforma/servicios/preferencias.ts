import type { PreferenciasAvisos } from "@inarimex/esquemas";
import { EntradaInvalida, NoAutenticado } from "../../../nucleo";
import type { Preferencia, RepositorioPreferencias } from "../repositorios/preferencias";

export function crearServicioPreferencias(repo: RepositorioPreferencias) {
  /** Sin preferencias, la cuenta de esa sesión ya no existe. */
  async function mias(): Promise<Preferencia[]> {
    const preferencias = await repo.mias();
    if (preferencias.length === 0) throw new NoAutenticado();
    return preferencias;
  }
  return {
    mias,
    /** Solo se guardan las categorías de la cuenta, y tienen que venir todas. */
    async guardar(elegidas: PreferenciasAvisos): Promise<void> {
      const nuevas = (await mias()).map(({ categoria }) => {
        const frecuencia = elegidas[categoria];
        if (!frecuencia || (frecuencia === "diario" && categoria !== "postulantes")) {
          throw new EntradaInvalida({ [categoria]: "Elige una de las opciones" });
        }
        return { categoria, frecuencia };
      });
      for (const nueva of nuevas) await repo.guardar(nueva);
    },
  };
}
