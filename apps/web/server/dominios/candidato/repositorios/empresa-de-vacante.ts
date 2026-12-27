import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";
import type { DatosDeLaEmpresa } from "../tipos";

/**
 * La empresa y la sucursal de una vacante, con el token del candidato (D-061, D-135). RLS solo deja
 * ver las que tienen una vacante publicada. No se piden ids ni datos fiscales.
 */
export type RepositorioEmpresaDeVacante = {
  deVacante(vacanteId: string): Promise<DatosDeLaEmpresa | null>;
};

type Fila = {
  organizaciones: { nombre_comercial: string; estado_verificacion: string } | null;
  sucursales: {
    nombre_corto: string | null;
    nombre_propio: string | null;
    domicilio: string | null;
    estado_verificacion: string;
  } | null;
};

export function crearRepositorioEmpresaDeVacante(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
): RepositorioEmpresaDeVacante {
  return {
    async deVacante(vacanteId) {
      const { data, error } = await cliente
        .from("vacantes")
        .select(
          `organizaciones ( nombre_comercial, estado_verificacion ),
           sucursales ( nombre_corto, nombre_propio, domicilio, estado_verificacion )`,
        )
        .eq("id", vacanteId)
        .maybeSingle();
      if (error) {
        console.error("candidato_empresa_fallo", { operacion: "de_vacante", codigo: error.code });
        throw new Error("Falló leer la empresa de la vacante");
      }
      const fila = data as Fila | null;
      if (!fila?.organizaciones || !fila.sucursales) return null;
      return {
        nombreComercial: fila.organizaciones.nombre_comercial,
        verificada: fila.organizaciones.estado_verificacion === "verificada",
        nombreCorto: fila.sucursales.nombre_corto,
        nombrePropio: fila.sucursales.nombre_propio,
        domicilio: fila.sucursales.domicilio,
        domicilioVerificado: fila.sucursales.estado_verificacion === "verificada",
      };
    },
  };
}
