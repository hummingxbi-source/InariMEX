import type { FrecuenciaAvisos } from "@inarimex/esquemas";
import { EntradaInvalida, NoAutenticado } from "../../../nucleo";
import type { Preferencia, RepositorioPreferencias } from "../repositorios/preferencias";

export function crearServicioPreferencias(repo: RepositorioPreferencias) {
  /** Sin preferencia, la cuenta de esa sesión ya no existe. */
  async function mia(): Promise<Preferencia> {
    const preferencia = await repo.mia();
    if (!preferencia) throw new NoAutenticado();
    return preferencia;
  }
  return {
    mia,
    /** La categoría sale de la cuenta, nunca del formulario. */
    async guardar(frecuencia: FrecuenciaAvisos): Promise<void> {
      const { categoria } = await mia();
      if (frecuencia === "diario" && categoria !== "postulantes") {
        throw new EntradaInvalida({ frecuencia: "Elige una de las opciones" });
      }
      await repo.guardar({ categoria, frecuencia });
    },
  };
}
