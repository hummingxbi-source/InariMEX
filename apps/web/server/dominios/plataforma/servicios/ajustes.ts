import { EntradaInvalida } from "../../../nucleo";
import type { RepositorioAjustes } from "../repositorios/ajustes";

const RECORDAR = "vacantes.dias_recordar_sin_atender";
const PAUSAR = "vacantes.dias_pausar_sin_atender";

/** Límites y plazos de la app (RF-55, D-179). Los rangos vienen de la base, que los vuelve a revisar. */
export function crearServicioAjustes(repo: RepositorioAjustes) {
  return {
    ver: () => repo.ver(),

    /** Recibe todo el formulario y guarda solo lo que cambió. Dice si hubo cambios. */
    async cambiar(formulario: Record<string, unknown>): Promise<boolean> {
      const errores: Record<string, string> = {};
      const cambios: Record<string, number> = {};
      const quedan: Record<string, number> = {};
      for (const { clave, valor, minimo, maximo, decimales } of await repo.ver()) {
        const escrito = String(formulario[clave] ?? "")
          .trim()
          .replaceAll(",", "");
        const numero = Number(escrito);
        const forma = decimales > 0 ? /^\d{1,9}(\.\d{1,2})?$/ : /^\d{1,9}$/;
        if (!forma.test(escrito) || numero < minimo || numero > maximo) {
          const texto = (n: number) => n.toLocaleString("es-MX");
          errores[clave] =
            `Escribe un número${decimales > 0 ? "" : " entero"}, de ${texto(minimo)} a ${texto(maximo)}`;
          continue;
        }
        quedan[clave] = numero;
        if (numero !== valor) cambios[clave] = numero;
      }
      const recordar = quedan[RECORDAR];
      const pausar = quedan[PAUSAR];
      if (recordar !== undefined && pausar !== undefined && pausar <= recordar) {
        errores[PAUSAR] = "La pausa va después del recordatorio. Escribe más días.";
      }
      if (Object.keys(errores).length > 0) throw new EntradaInvalida(errores);
      if (Object.keys(cambios).length === 0) return false;
      await repo.poner(cambios);
      return true;
    },
  };
}
