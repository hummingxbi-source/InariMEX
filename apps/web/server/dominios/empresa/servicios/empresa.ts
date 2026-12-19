import type { DatosContactoEquipo, DatosPerfilEmpresa } from "@inarimex/esquemas";
import { Prohibido } from "../../../nucleo";
import type { RepositorioEmpresa } from "../repositorios/empresa";
import { type MiEmpresa, SinEmpresa } from "../tipos";

/**
 * Perfil de la empresa (RF-02). La empresa de quien pide sale de la sesión: el servicio recibe
 * el id del usuario autorizado, nunca un id de empresa del navegador.
 */
export function crearServicioEmpresa(deps: { repo: RepositorioEmpresa; nuevoId?: () => string }) {
  const { repo, nuevoId = () => crypto.randomUUID() } = deps;

  return {
    obtenerMia(usuarioId: string): Promise<MiEmpresa | null> {
      return repo.obtenerMia(usuarioId);
    },

    /** La empresa de quien pide; si aún no la registra, lanza SinEmpresa (va al primer ingreso). */
    async exigirMia(usuarioId: string): Promise<MiEmpresa> {
      const empresa = await repo.obtenerMia(usuarioId);
      if (!empresa) throw new SinEmpresa();
      return empresa;
    },

    /** Crea la empresa la primera vez y la actualiza después. Devuelve si se creó. */
    async guardarPerfil(
      usuarioId: string,
      datos: DatosPerfilEmpresa,
    ): Promise<{ creada: boolean }> {
      const { puesto, celular, ...perfil } = datos;
      const actual = await repo.obtenerMia(usuarioId);
      if (actual) {
        if (actual.rol !== "dueno") throw new Prohibido();
        await repo.actualizar(actual.id, perfil);
      } else {
        await repo.crear(nuevoId(), perfil);
      }
      await repo.actualizarContacto(usuarioId, { puesto, celular });
      return { creada: !actual };
    },

    /** Puesto y celular de quien pide, con cualquier rol. */
    async guardarContacto(usuarioId: string, contacto: DatosContactoEquipo): Promise<void> {
      await this.exigirMia(usuarioId);
      await repo.actualizarContacto(usuarioId, contacto);
    },
  };
}

export type ServicioEmpresa = ReturnType<typeof crearServicioEmpresa>;
