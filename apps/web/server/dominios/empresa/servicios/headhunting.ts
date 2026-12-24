import type { DatosHeadhunting } from "@inarimex/esquemas";
import type { RepositorioHeadhunting } from "../repositorios/headhunting";
import type { PerfilTerna, SolicitudHeadhunting } from "../tipos";

/** Headhunting (RF-70, RF-72). La base valida permisos; aquí solo se orquesta. */
export type DependenciasHeadhunting = { repo: RepositorioHeadhunting };

export function crearServicioHeadhunting({ repo }: DependenciasHeadhunting) {
  return {
    async panel(): Promise<{
      solicitudes: SolicitudHeadhunting[];
      sucursales: { id: string; nombre: string }[];
    }> {
      const [solicitudes, sucursales] = await Promise.all([repo.solicitudes(), repo.sucursales()]);
      return { solicitudes, sucursales };
    },

    crear(datos: DatosHeadhunting): Promise<void> {
      return repo.crear(datos);
    },

    terna(solicitudId: string): Promise<PerfilTerna[]> {
      return repo.terna(solicitudId);
    },

    responderTerna(
      solicitudId: string,
      posicion: number,
      respuesta: "interesa" | "no_interesa",
    ): Promise<void> {
      return repo.responderTerna(solicitudId, posicion, respuesta);
    },
  };
}

export type ServicioHeadhunting = ReturnType<typeof crearServicioHeadhunting>;
