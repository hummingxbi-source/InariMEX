import type { DatosCerrarDispositivo } from "@inarimex/esquemas";
import type { Sesion } from "../../../nucleo";
import type { RepositorioDispositivos } from "../repositorios/dispositivos";

/** Ver y cerrar los dispositivos que tienen la cuenta abierta (RF-06, D-124). */
export function crearServicioDispositivos({
  sesion,
  repo,
  limitar,
}: {
  sesion: Pick<Sesion, "usuarioId">;
  repo: RepositorioDispositivos;
  limitar: (clave: string) => Promise<void>;
}) {
  return {
    async abiertos() {
      const sesiones = await repo.abiertas();
      return sesiones.map(({ id, nombre, visto_en, actual }) => ({
        id,
        nombre: nombre ?? "Otro dispositivo",
        visto: visto_en,
        actual,
      }));
    },
    /** Que ya no estuviera abierto no es un error: quedó como la persona quería. */
    async cerrar({ id }: DatosCerrarDispositivo): Promise<void> {
      await limitar(`usuario:${sesion.usuarioId}`);
      await repo.cerrar(id === "todos" ? null : id);
    },
  };
}
