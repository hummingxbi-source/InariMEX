import type { DatosBorrarCuenta } from "@inarimex/esquemas";
import { DemasiadasPeticiones, EntradaInvalida, type Sesion } from "../../../nucleo";
import type { RepositorioAuth } from "../repositorios/auth";
import type { RepositorioCuenta } from "../repositorios/cuenta";

export type DependenciasCuenta = {
  sesion: Pick<Sesion, "usuarioId" | "rol">;
  repo: RepositorioCuenta;
  auth: Pick<RepositorioAuth, "entrarConContrasena">;
  limitar: (clave: string) => Promise<void>;
};

const UNICO_DUENO = "Antes de borrar tu cuenta, deja a otra persona como dueña de la empresa.";

export function crearServicioCuenta({ sesion, repo, auth, limitar }: DependenciasCuenta) {
  return {
    situacion: () => repo.situacion(),

    /** Pide la contraseña otra vez: una sesión abierta en un celular prestado no basta. */
    async borrar({ contrasena }: DatosBorrarCuenta): Promise<void> {
      await limitar(`usuario:${sesion.usuarioId}`);
      const entrada = await auth.entrarConContrasena(await repo.correo(), contrasena);
      if (!entrada.ok) {
        if (entrada.motivo === "credenciales") {
          throw new EntradaInvalida({ contrasena: "Esa no es tu contraseña. Vuelve a intentar" });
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
