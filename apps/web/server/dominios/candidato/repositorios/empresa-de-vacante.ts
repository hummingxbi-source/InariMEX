import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";
import type { DatosDeLaEmpresa, DatosDelPerfil } from "../tipos";

/**
 * La empresa y la sucursal de una vacante, con el token del candidato (D-061, D-135). RLS solo deja
 * ver las que tienen una vacante publicada. No se piden ids ni datos fiscales.
 */
export type RepositorioEmpresaDeVacante = {
  deVacante(vacanteId: string): Promise<DatosDeLaEmpresa | null>;
  /** El perfil completo (D-137). Solo salen las sucursales con una vacante abierta. */
  perfil(vacanteId: string): Promise<DatosDelPerfil | null>;
};

const LIMITE_VACANTES = 100;
const LIMITE_SUCURSALES = 100;

function fallo(operacion: string, error: { code?: string }): never {
  console.error("candidato_empresa_fallo", { operacion, codigo: error.code });
  throw new Error("Falló leer la empresa de la vacante");
}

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
      if (error) fallo("de_vacante", error);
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

    async perfil(vacanteId) {
      const origen = await cliente
        .from("vacantes")
        .select("organizacion_id, sucursal_id")
        .eq("id", vacanteId)
        .maybeSingle();
      if (origen.error) fallo("perfil_origen", origen.error);
      if (!origen.data) return null;
      const organizacionId = origen.data.organizacion_id as string;
      const [empresa, sucursales, vacantes] = await Promise.all([
        cliente
          .from("organizaciones")
          .select("nombre_comercial, sector, descripcion, logo_path, estado_verificacion")
          .eq("id", organizacionId)
          .maybeSingle(),
        cliente
          .from("sucursales")
          .select("id, nombre_corto, nombre_propio, domicilio, municipio, estado_verificacion")
          .eq("organizacion_id", organizacionId)
          .order("nombre_corto", { ascending: true })
          .limit(LIMITE_SUCURSALES),
        // RLS ya deja solo las publicadas, vigentes y sin pausa.
        cliente
          .from("vacantes")
          .select("id, sucursal_id, titulo, municipio, sueldo_min, sueldo_max, turno")
          .eq("organizacion_id", organizacionId)
          .order("publicada_en", { ascending: false })
          .limit(LIMITE_VACANTES),
      ]);
      const error = empresa.error ?? sucursales.error ?? vacantes.error;
      if (error) fallo("perfil", error);
      if (!empresa.data) return null;
      return {
        nombreComercial: empresa.data.nombre_comercial,
        sector: empresa.data.sector,
        descripcion: empresa.data.descripcion,
        tieneLogo: Boolean(empresa.data.logo_path),
        verificada: empresa.data.estado_verificacion === "verificada",
        sucursalId: origen.data.sucursal_id,
        sucursales: (sucursales.data ?? []).map((s) => ({
          id: s.id,
          nombreCorto: s.nombre_corto,
          nombrePropio: s.nombre_propio,
          domicilio: s.domicilio,
          municipio: s.municipio,
          domicilioVerificado: s.estado_verificacion === "verificada",
        })),
        vacantes: (vacantes.data ?? []).map((v) => ({
          id: v.id,
          sucursalId: v.sucursal_id,
          titulo: v.titulo,
          municipio: v.municipio,
          sueldoMin: v.sueldo_min,
          sueldoMax: v.sueldo_max,
          turno: v.turno,
        })),
      };
    },
  };
}
