import type { DatosEstadoCuenta } from "@inarimex/esquemas";
import { EntradaInvalida, NoEncontrado } from "../../../nucleo";
import type {
  CambioDeCuenta,
  Cuenta,
  CuentaEncontrada,
  RepositorioCuentas,
} from "../repositorios/cuentas";
import { ResolucionRechazada } from "../repositorios/verificacion";

export const MENSAJES_CUENTAS = {
  cambio: "Alguien ya cambió esta cuenta. Revisa cómo está antes de decidir.",
  unicoDueno:
    "Es la única persona dueña de su empresa, así que no se puede borrar. Si el problema es la empresa, suspéndela.",
} as const;

/** Cuentas de candidatos y de personas de una empresa (RF-81). Las de administrador no pasan por aquí. */
export function crearServicioCuentas(repo: RepositorioCuentas) {
  async function intentar(accion: Promise<void>): Promise<void> {
    try {
      await accion;
    } catch (error) {
      if (!(error instanceof ResolucionRechazada)) throw error;
      throw new EntradaInvalida({
        formulario:
          error.pista === "ultimo_dueno" ? MENSAJES_CUENTAS.unicoDueno : MENSAJES_CUENTAS.cambio,
      });
    }
  }

  return {
    suspendidas: (): Promise<CuentaEncontrada[]> => repo.buscar(null),
    buscar: (texto: string): Promise<CuentaEncontrada[]> => repo.buscar(texto),

    async ver(id: string): Promise<{ cuenta: Cuenta; historial: CambioDeCuenta[] }> {
      const [cuenta, historial] = await Promise.all([repo.ver(id), repo.historial(id)]);
      if (!cuenta) throw new NoEncontrado();
      return { cuenta, historial };
    },

    cambiarEstado: (id: string, datos: DatosEstadoCuenta): Promise<void> =>
      intentar(repo.cambiarEstado(id, datos.estado, datos.nota)),

    async borrar(id: string, motivo: string): Promise<void> {
      const cuenta = await repo.ver(id);
      if (!cuenta) throw new NoEncontrado();
      // Se revisa antes de tocar la foto; la base lo repite al borrar.
      if (cuenta.unicoDueno) throw new EntradaInvalida({ formulario: MENSAJES_CUENTAS.unicoDueno });
      if (cuenta.rol === "candidato") await repo.borrarFoto(id);
      await intentar(repo.borrar(id, motivo));
    },
  };
}
