import type {
  DatosBorrarCuenta,
  DatosCambiarContrasena,
  DatosCambiarCorreo,
  DatosCodigoDeCorreo,
  DatosDescargar,
} from "@inarimex/esquemas";
import {
  DemasiadasPeticiones,
  EntradaInvalida,
  type Sesion,
  sesionDesdeTokens,
} from "../../../nucleo";
import type { RepositorioAuth } from "../repositorios/auth";
import type { RepositorioCuenta } from "../repositorios/cuenta";
import { MENSAJES_ACCESO } from "./acceso";
import { escribirMisDatos } from "./mis-datos";

export type DependenciasCuenta = {
  sesion: Pick<Sesion, "usuarioId" | "rol" | "recordar">;
  repo: RepositorioCuenta;
  auth: Pick<
    RepositorioAuth,
    | "entrarConContrasena"
    | "cerrarSesion"
    | "cambiarContrasena"
    | "pedirCambioDeCorreo"
    | "confirmarCambioDeCorreo"
  >;
  limitar: (clave: string) => Promise<void>;
};

const NO_ES_TU_CONTRASENA = "Esa no es tu contraseña. Vuelve a intentar";
const UNICO_DUENO = "Antes de borrar tu cuenta, deja a otra persona como dueña de la empresa.";

export function crearServicioCuenta({ sesion, repo, auth, limitar }: DependenciasCuenta) {
  /** Pide la contraseña otra vez: una sesión abierta en un celular prestado no basta. */
  async function comprobarContrasena(contrasena: string): Promise<void> {
    await limitar(`usuario:${sesion.usuarioId}`);
    const entrada = await auth.entrarConContrasena(await repo.correo(), contrasena);
    if (entrada.ok) return auth.cerrarSesion(entrada.tokens.access_token);
    if (entrada.motivo === "credenciales") {
      throw new EntradaInvalida({ contrasena: NO_ES_TU_CONTRASENA });
    }
    if (entrada.motivo === "limite") throw new DemasiadasPeticiones(60);
    throw new Error("No se pudo comprobar la contraseña");
  }

  return {
    situacion: () => repo.situacion(),
    correo: () => repo.correo(),
    correoPorConfirmar: () => repo.correoPorConfirmar(),
    correoNoLlega: () => repo.correoNoLlega(),

    /** Quita el bloqueo. Si vuelve a rebotar, se bloquea otra vez. */
    async volverAEscribirme(): Promise<void> {
      await limitar(`usuario:${sesion.usuarioId}`);
      await repo.volverAEscribirme();
    },

    async pedirCambioDeCorreo({ correo: nuevo, contrasena }: DatosCambiarCorreo): Promise<void> {
      await limitar(`usuario:${sesion.usuarioId}`);
      const actual = await repo.correo();
      if (nuevo === actual.toLowerCase()) {
        throw new EntradaInvalida({ correo: "Ya entras con ese correo. Escribe otro" });
      }
      const pedido = await auth.pedirCambioDeCorreo(actual, contrasena, nuevo);
      if (pedido.ok) return;
      switch (pedido.motivo) {
        case "credenciales":
          throw new EntradaInvalida({ contrasena: NO_ES_TU_CONTRASENA });
        case "ocupado":
          throw new EntradaInvalida({ correo: "No se puede usar ese correo. Prueba con otro" });
        case "limite":
          throw new DemasiadasPeticiones(60);
        default:
          throw new Error("No se pudo pedir el cambio de correo en Supabase Auth");
      }
    },

    /** Devuelve la sesión con el correo nuevo, o null si falta el código del otro buzón. */
    async confirmarCodigoDeCorreo({ buzon, codigo }: DatosCodigoDeCorreo): Promise<Sesion | null> {
      await limitar(`usuario:${sesion.usuarioId}`);
      // Las direcciones salen de la cuenta, nunca del formulario.
      const [actual, nuevo] = await Promise.all([repo.correo(), repo.correoPorConfirmar()]);
      if (!nuevo) {
        throw new EntradaInvalida({ codigo: "Los códigos ya vencieron. Pide el cambio otra vez" });
      }
      const r = await auth.confirmarCambioDeCorreo(buzon === "actual" ? actual : nuevo, codigo);
      if (!r.ok) {
        throw new EntradaInvalida({ codigo: "Ese código no es o ya venció. Revisa el correo" });
      }
      if (!r.tokens) return null;
      const nueva = sesionDesdeTokens(r.tokens, { recordar: sesion.recordar });
      if (!nueva) throw new Error("Supabase Auth devolvió una sesión sin rol");
      return nueva;
    },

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

    /** El archivo con todo lo suyo. */
    async descargarDatos({ contrasena }: DatosDescargar): Promise<string> {
      await comprobarContrasena(contrasena);
      return escribirMisDatos(await repo.misDatos());
    },

    async borrar({ contrasena }: DatosBorrarCuenta): Promise<void> {
      await comprobarContrasena(contrasena);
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
