import type { DatosBorrarCuenta, DatosCambiarContrasena } from "@inarimex/esquemas";
import {
  DemasiadasPeticiones,
  EntradaInvalida,
  type Sesion,
  sesionDesdeTokens,
} from "../../../nucleo";
import type { RepositorioAuth } from "../repositorios/auth";
import type { RepositorioCuenta } from "../repositorios/cuenta";
import { MENSAJES_ACCESO } from "./acceso";

export type DependenciasCuenta = {
  sesion: Pick<Sesion, "usuarioId" | "rol" | "recordar">;
  repo: RepositorioCuenta;
  auth: Pick<RepositorioAuth, "entrarConContrasena" | "cambiarContrasena">;
  limitar: (clave: string) => Promise<void>;
};

const NO_ES_TU_CONTRASENA = "Esa no es tu contraseña. Vuelve a intentar";
const UNICO_DUENO = "Antes de borrar tu cuenta, deja a otra persona como dueña de la empresa.";

export function crearServicioCuenta({ sesion, repo, auth, limitar }: DependenciasCuenta) {
  return {
    situacion: () => repo.situacion(),
    correo: () => repo.correo(),

    /** Devuelve la sesión nueva: las demás, también la que traía, se cierran. */
    async cambiarContrasena({ actual, contrasena }: DatosCambiarContrasena): Promise<Sesion> {
      await limitar(`usuario:${sesion.usuarioId}`);
      const cambio = await auth.cambiarContrasena(await repo.correo(), actual, contrasena);
      if (!cambio.ok) {
        switch (cambio.motivo) {
          case "credenciales":
            throw new EntradaInvalida({ actual: NO_ES_TU_CONTRASENA });
          case "contrasena_debil":
            throw new EntradaInvalida({ contrasena: MENSAJES_ACCESO.contrasenaDebil });
          case "misma_contrasena":
            throw new EntradaInvalida({ contrasena: MENSAJES_ACCESO.mismaContrasena });
          case "limite":
            throw new DemasiadasPeticiones(60);
          default:
            throw new Error("No se pudo cambiar la contraseña en Supabase Auth");
        }
      }
      const nueva = sesionDesdeTokens(cambio.tokens, { recordar: sesion.recordar });
      if (!nueva) throw new Error("Supabase Auth devolvió una sesión sin rol");
      return nueva;
    },

    /** Pide la contraseña otra vez: una sesión abierta en un celular prestado no basta. */
    async borrar({ contrasena }: DatosBorrarCuenta): Promise<void> {
      await limitar(`usuario:${sesion.usuarioId}`);
      const entrada = await auth.entrarConContrasena(await repo.correo(), contrasena);
      if (!entrada.ok) {
        if (entrada.motivo === "credenciales") {
          throw new EntradaInvalida({ contrasena: NO_ES_TU_CONTRASENA });
        }
        if (entrada.motivo === "limite") throw new DemasiadasPeticiones(60);
        throw new Error("No se pudo comprobar la contraseña");
      }
      // Se revisa antes de tocar la foto; la base lo repite al borrar.
      if ((await repo.situacion()) === "unico_dueno") {
        throw new EntradaInvalida({ formulario: UNICO_DUENO });
      }
      if (sesion.rol === "candidato") await repo.borrarFoto();
      if ((await repo.borrar()) === "unico_dueno") {
        throw new EntradaInvalida({ formulario: UNICO_DUENO });
      }
    },
  };
}
