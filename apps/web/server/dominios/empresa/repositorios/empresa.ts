import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";
import type { Empresa, MiEmpresa } from "../tipos";

/**
 * Consultas del perfil de empresa con el token del usuario: RLS aplica (ARQUITECTURA 3.1).
 * No decide permisos: si RLS niega, la consulta no encuentra nada o falla con 42501.
 */
export type RepositorioEmpresa = {
  /** La empresa de quien tiene la sesión, o null si aún no la registra. */
  obtenerMia(usuarioId: string): Promise<MiEmpresa | null>;
  /** Crea la empresa; la base hace dueño a quien tiene la sesión. */
  crear(id: string, datos: DatosDeEmpresa): Promise<void>;
  actualizar(id: string, datos: DatosDeEmpresa): Promise<void>;
  actualizarContacto(
    usuarioId: string,
    contacto: { puesto: string; celular: string },
  ): Promise<void>;
};

/** Lo que la empresa escribe de sí misma. El municipio sale de cada sucursal (D-073). */
export type DatosDeEmpresa = Omit<Empresa, "id" | "verificada" | "municipio">;

type Fila = Record<string, unknown>;

function fallo(operacion: string, error: { code?: string }): never {
  // Sin datos personales en el registro (RNF-38).
  console.error("empresa_repositorio_fallo", { operacion, codigo: error.code });
  throw new Error(`Falló ${operacion}`);
}

const aColumnas = (d: DatosDeEmpresa) => ({
  nombre_comercial: d.nombreComercial,
  sector: d.sector,
  descripcion: d.descripcion,
  marca: d.marca,
  sede: d.sede,
});

export function crearRepositorioEmpresa(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
): RepositorioEmpresa {
  return {
    async obtenerMia(usuarioId) {
      const { data, error } = await cliente
        .from("miembros")
        .select(
          "rol, puesto, celular, organizaciones ( id, nombre_comercial, sector, municipio, descripcion, marca, sede, estado_verificacion )",
        )
        .eq("perfil_id", usuarioId)
        .maybeSingle();
      if (error) fallo("obtener_mi_empresa", error);
      const fila = data as Fila | null;
      const empresa = fila?.organizaciones as Fila | null | undefined;
      if (!fila || !empresa) return null;
      return {
        id: empresa.id as string,
        nombreComercial: empresa.nombre_comercial as string,
        sector: empresa.sector as Empresa["sector"],
        municipio: (empresa.municipio as string | null) ?? null,
        descripcion: (empresa.descripcion as string | null) ?? null,
        marca: (empresa.marca as string | null) ?? null,
        sede: (empresa.sede as string | null) ?? null,
        verificada: empresa.estado_verificacion === "verificada",
        estadoVerificacion: empresa.estado_verificacion as MiEmpresa["estadoVerificacion"],
        rol: fila.rol as MiEmpresa["rol"],
        puesto: (fila.puesto as string | null) ?? null,
        celular: (fila.celular as string | null) ?? null,
      };
    },

    async crear(id, datos) {
      // Sin `returning`: el renglón se lee después con obtenerMia, ya con su dueño.
      const { error } = await cliente.from("organizaciones").insert({ id, ...aColumnas(datos) });
      if (error) fallo("crear_empresa", error);
    },

    async actualizar(id, datos) {
      const { error } = await cliente.from("organizaciones").update(aColumnas(datos)).eq("id", id);
      if (error) fallo("actualizar_empresa", error);
    },

    async actualizarContacto(usuarioId, { puesto, celular }) {
      const { error } = await cliente
        .from("miembros")
        .update({ puesto, celular })
        .eq("perfil_id", usuarioId);
      if (error) fallo("actualizar_contacto", error);
    },
  };
}
