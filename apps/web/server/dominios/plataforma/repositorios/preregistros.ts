import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";
import { fallo } from "./verificacion";

export type Preregistro = {
  tipo: "candidato" | "empresa";
  /** Orden de llegada en la landing. */
  numero: number;
  correo: string;
  sector: "salud" | "restaurantes" | "escuelas" | "otro" | null;
};

export type ResumenPreregistros = {
  candidatos: number;
  candidatosActivados: number;
  empresas: number;
  empresasActivadas: number;
};

/** Con el token del administrador: la base exige su segundo factor. No usa la llave de servicio. */
export function crearRepositorioPreregistros(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
) {
  return {
    async resumen(): Promise<ResumenPreregistros> {
      const { data, error } = await cliente.rpc("resumen_preregistros");
      if (error) fallo("resumen_preregistros", error);
      return {
        candidatos: data.candidatos,
        candidatosActivados: data.candidatos_activados,
        empresas: data.empresas,
        empresasActivadas: data.empresas_activadas,
      };
    },

    /** Su número, o null si esa cuenta no se pre-registró. */
    async numeroDe(cuentaId: string): Promise<number | null> {
      const { data, error } = await cliente
        .from("preregistros_importados")
        .select("numero")
        .eq("usuario_id", cuentaId)
        .maybeSingle();
      if (error) fallo("numero_preregistro", error);
      return data?.numero ?? null;
    },

    async importar(filas: Preregistro[]): Promise<{ nuevos: number; reconocidos: number }> {
      const { data, error } = await cliente.rpc("importar_preregistros", { p_filas: filas });
      if (error) fallo("importar_preregistros", error);
      return { nuevos: data.nuevos, reconocidos: data.reconocidos };
    },

    async vaciar(): Promise<number> {
      const { data, error } = await cliente.rpc("vaciar_preregistros");
      if (error) fallo("vaciar_preregistros", error);
      return data;
    },
  };
}

export type RepositorioPreregistros = ReturnType<typeof crearRepositorioPreregistros>;
