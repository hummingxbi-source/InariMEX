import type { DatosDomicilio, DatosFiscales } from "@inarimex/esquemas";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";
import type { Resolucion, RfcDeEmpresa, Sucursal } from "../tipos";

/** La base no aceptó el cambio. `pista` dice qué regla falló (hint), o "repetido" si ya existe. */
export class VerificacionRechazada extends Error {
  constructor(readonly pista?: string) {
    super("La base no aceptó el cambio de verificación");
    this.name = "VerificacionRechazada";
  }
}

export type CamposSucursal = DatosDomicilio & { nombreCorto?: string };

/** Datos de verificación con el token del usuario: RLS solo deja leer y escribir al dueño. */
export type RepositorioVerificacion = {
  /** El RFC vigente: el más reciente que no fue rechazado. */
  rfcVigente(empresaId: string): Promise<RfcDeEmpresa | null>;
  crearRfc(id: string, empresaId: string, datos: DatosFiscales): Promise<void>;
  actualizarRfc(id: string, datos: DatosFiscales): Promise<void>;
  ponerConstancia(rfcId: string, ruta: string | null): Promise<void>;
  /** Ids de todos sus RFC, también los rechazados. */
  idsDeRfc(empresaId: string): Promise<string[]>;
  /** Locales activos, del más antiguo al más nuevo. */
  sucursales(empresaId: string): Promise<Sucursal[]>;
  crearSucursal(id: string, empresaId: string, campos: CamposSucursal): Promise<void>;
  actualizarSucursal(id: string, campos: CamposSucursal): Promise<void>;
  nombrarSucursal(id: string, nombreCorto: string): Promise<void>;
  ultimaResolucion(empresaId: string): Promise<Resolucion | null>;
  /** El correo de la cuenta es genérico (lo decide la base con el de Auth). */
  necesitaIdentificacion(): Promise<boolean>;
  enviar(): Promise<void>;
};

const MAXIMO_SUCURSALES = 100;

function fallo(operacion: string, error: { code?: string; hint?: string | null }): never {
  if (error.code === "23505") throw new VerificacionRechazada("repetido");
  if (error.hint && /^[a-z_]+$/.test(error.hint)) throw new VerificacionRechazada(error.hint);
  // Sin datos personales ni fiscales en el registro (RNF-38).
  console.error("verificacion_repositorio_fallo", { operacion, codigo: error.code });
  throw new Error(`Falló ${operacion}`);
}

const columnasFiscales = (d: DatosFiscales) => ({
  rfc: d.rfc,
  razon_social: d.razonSocial,
  cp_fiscal: d.cpFiscal,
});

const columnasSucursal = (c: CamposSucursal) => ({
  domicilio: c.domicilio,
  municipio: c.municipio,
  cp: c.cp,
  // El pin del mapa (D-074). Sin pin no se borra uno que ya estaba.
  ...(c.latitud === null || c.longitud === null
    ? {}
    : { latitud: c.latitud, longitud: c.longitud }),
  ...(c.nombreCorto === undefined ? {} : { nombre_corto: c.nombreCorto }),
});

export function crearRepositorioVerificacion(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
): RepositorioVerificacion {
  return {
    async rfcVigente(empresaId) {
      const { data, error } = await cliente
        .from("organizacion_rfc")
        .select("id, rfc, razon_social, cp_fiscal, constancia_path, estado")
        .eq("organizacion_id", empresaId)
        .neq("estado", "rechazado")
        .order("creado_en", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) fallo("rfc_vigente", error);
      if (!data) return null;
      return {
        id: data.id,
        rfc: data.rfc,
        razonSocial: data.razon_social,
        cpFiscal: data.cp_fiscal,
        constanciaRuta: data.constancia_path,
        verificado: data.estado === "verificado",
      };
    },

    async crearRfc(id, empresaId, datos) {
      const { error } = await cliente
        .from("organizacion_rfc")
        .insert({ id, organizacion_id: empresaId, ...columnasFiscales(datos) });
      if (error) fallo("crear_rfc", error);
    },

    async actualizarRfc(id, datos) {
      const { error } = await cliente
        .from("organizacion_rfc")
        .update(columnasFiscales(datos))
        .eq("id", id);
      if (error) fallo("actualizar_rfc", error);
    },

    async ponerConstancia(rfcId, ruta) {
      const { error } = await cliente
        .from("organizacion_rfc")
        .update({ constancia_path: ruta })
        .eq("id", rfcId);
      if (error) fallo("poner_constancia", error);
    },

    async idsDeRfc(empresaId) {
      const { data, error } = await cliente
        .from("organizacion_rfc")
        .select("id")
        .eq("organizacion_id", empresaId)
        .limit(100);
      if (error) fallo("ids_de_rfc", error);
      return (data ?? []).map((f) => f.id);
    },

    async sucursales(empresaId) {
      const { data, error } = await cliente
        .from("sucursales")
        .select(
          "id, nombre_corto, domicilio, municipio, cp, latitud, longitud, estado_verificacion",
        )
        .eq("organizacion_id", empresaId)
        .eq("estado", "activa")
        .order("creado_en", { ascending: true })
        .order("id", { ascending: true })
        .limit(MAXIMO_SUCURSALES);
      if (error) fallo("sucursales", error);
      return (data ?? []).map((l) => ({
        id: l.id,
        nombreCorto: l.nombre_corto,
        domicilio: l.domicilio,
        municipio: l.municipio,
        cp: l.cp,
        latitud: l.latitud === null ? null : Number(l.latitud),
        longitud: l.longitud === null ? null : Number(l.longitud),
        estadoVerificacion: l.estado_verificacion as Sucursal["estadoVerificacion"],
      }));
    },

    async crearSucursal(id, empresaId, campos) {
      const { error } = await cliente
        .from("sucursales")
        .insert({ id, organizacion_id: empresaId, ...columnasSucursal(campos) });
      if (error) fallo("crear_sucursal", error);
    },

    async actualizarSucursal(id, campos) {
      const { error } = await cliente
        .from("sucursales")
        .update(columnasSucursal(campos))
        .eq("id", id);
      if (error) fallo("actualizar_sucursal", error);
    },

    async nombrarSucursal(id, nombreCorto) {
      const { error } = await cliente
        .from("sucursales")
        .update({ nombre_corto: nombreCorto })
        .eq("id", id);
      if (error) fallo("nombrar_sucursal", error);
    },

    async necesitaIdentificacion() {
      const { data, error } = await cliente.rpc("necesita_identificacion");
      if (error) fallo("necesita_identificacion", error);
      return data === true;
    },

    async ultimaResolucion(empresaId) {
      const { data, error } = await cliente
        .from("verificaciones")
        .select("resultado, nota, creado_en")
        .eq("organizacion_id", empresaId)
        .eq("tipo", "resolucion")
        .is("sucursal_id", null)
        .is("rfc_id", null)
        .order("creado_en", { ascending: false })
        .order("id", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) fallo("ultima_resolucion", error);
      if (!data) return null;
      return {
        resultado: data.resultado as Resolucion["resultado"],
        nota: data.nota,
        fecha: data.creado_en,
      };
    },

    async enviar() {
      const { error } = await cliente.rpc("enviar_a_verificacion");
      if (error) fallo("enviar_a_verificacion", error);
    },
  };
}
