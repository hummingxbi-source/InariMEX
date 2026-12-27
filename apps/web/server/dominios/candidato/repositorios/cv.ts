import {
  type BusquedaPrevia,
  type CamposSectorCv,
  camposSectorCvDe,
  esquemaBusquedaPrevia,
} from "@inarimex/esquemas";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";
import type {
  CamposPerfil,
  Certificacion,
  Cv,
  Experiencia,
  Formacion,
  TipoRenglon,
} from "../tipos";
import { SinPerfilDeCandidato } from "../tipos";

/**
 * Consultas del CV con el token del candidato: RLS aplica (ARQUITECTURA 3.1).
 * Única capa de la Parte A que conoce Supabase y los nombres de columnas.
 * No decide permisos: si RLS niega, la consulta no encuentra nada.
 */
export type RepositorioCv = {
  obtener(candidatoId: string): Promise<Cv | null>;
  crear(candidatoId: string): Promise<void>;
  actualizarNombre(candidatoId: string, nombre: string): Promise<void>;
  actualizar(candidatoId: string, campos: CamposPerfil): Promise<void>;
  contar(tipo: TipoRenglon, candidatoId: string): Promise<number>;
  agregar(tipo: TipoRenglon, candidatoId: string, datos: RenglonSinId): Promise<void>;
  /** Devuelve cuántos renglones borró (0 si no existe o no es del candidato). */
  borrar(tipo: TipoRenglon, candidatoId: string, id: string): Promise<number>;
};

export type RenglonSinId =
  | Omit<Experiencia, "id">
  | Omit<Formacion, "id">
  | Omit<Certificacion, "id">;

const LIMITE_RENGLONES = 15;

/** Error de base inesperado: se registra sin datos personales y se lanza genérico. */
function fallo(operacion: string, error: { code?: string; message?: string }): never {
  console.error("candidato_repositorio_fallo", { operacion, codigo: error.code });
  throw new Error(`Falló ${operacion}`);
}

function datosDelToken(tokenAcceso: string): Record<string, unknown> | null {
  try {
    const parte = tokenAcceso.split(".")[1] ?? "";
    const json = atob(parte.replace(/-/g, "+").replace(/_/g, "/"));
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(json, (c) => c.charCodeAt(0))));
  } catch {
    return null;
  }
}

/** El correo viene en el token que entregó Supabase Auth; el Worker lo guardó cifrado. */
export function correoDelToken(tokenAcceso: string): string | null {
  const datos = datosDelToken(tokenAcceso);
  return typeof datos?.email === "string" ? datos.email : null;
}

/**
 * Lo que buscó en "Vacantes cerca de ti" antes de registrarse (user_metadata.busqueda).
 * La persona puede editar user_metadata, así que solo sirve para prellenar: se valida y
 * pasa por el mismo esquema del paso 1 al guardarse.
 */
export function busquedaDelToken(tokenAcceso: string): BusquedaPrevia | null {
  const metadatos = datosDelToken(tokenAcceso)?.user_metadata as
    | Record<string, unknown>
    | undefined;
  const leida = esquemaBusquedaPrevia.safeParse(metadatos?.busqueda);
  return leida.success ? leida.data : null;
}

const aColumnas = (c: CamposPerfil) => {
  const columnas: Record<string, unknown> = {
    municipio: c.municipio,
    sector: c.sector,
    puesto_deseado: c.puestoDeseado,
    sin_experiencia: c.sinExperiencia,
    sueldo_min: c.sueldoMin,
    sueldo_max: c.sueldoMax,
    turnos: c.turnos,
    disponibilidad: c.disponibilidad,
    traslado_min: c.trasladoMin,
    habilidades: c.habilidades,
    idiomas: c.idiomas,
    resumen: c.resumen,
    campos_sector: c.camposSector,
    diseno: c.diseno,
    visible: c.visible,
  };
  return Object.fromEntries(Object.entries(columnas).filter(([, v]) => v !== undefined));
};

const renglonAColumnas = (tipo: TipoRenglon, d: RenglonSinId): Record<string, unknown> => {
  if (tipo === "experiencias") {
    const e = d as Omit<Experiencia, "id">;
    return {
      puesto: e.puesto,
      empresa: e.empresa,
      inicio: e.inicio,
      fin: e.fin,
      actividades: e.actividades,
    };
  }
  if (tipo === "formaciones") {
    const f = d as Omit<Formacion, "id">;
    return {
      grado: f.grado,
      escuela: f.escuela,
      carrera: f.carrera,
      inicio: f.inicio,
      fin: f.fin,
      en_curso: f.enCurso,
      cedula: f.cedula,
    };
  }
  const c = d as Omit<Certificacion, "id">;
  return { nombre: c.nombre, emisor: c.emisor, anio: c.anio };
};

type Fila = Record<string, unknown>;

/** Lo guardado pasa por el esquema de su sector: si algo ya no cuadra, sale vacío y no falla. */
function camposDelSector(sector: Cv["sector"], guardado: unknown): CamposSectorCv | null {
  if (!sector) return null;
  const esquema = camposSectorCvDe(sector);
  const leido = esquema.safeParse(guardado ?? {});
  return leido.success ? leido.data : esquema.parse({});
}

function aCv(fila: Fila, correo: string | null): Cv {
  const lista = (v: unknown) => (Array.isArray(v) ? (v as Fila[]) : []);
  const fecha = (v: unknown) => (typeof v === "string" ? v.slice(0, 10) : null);
  return {
    candidatoId: fila.perfil_id as string,
    nombre: ((fila.perfiles as Fila | null)?.nombre as string | null) ?? null,
    correo,
    celular: ((fila.candidato_contacto as Fila | null)?.celular as string | null) ?? null,
    municipio: (fila.municipio as string | null) ?? null,
    codigoPostal: ((fila.candidato_ubicacion as Fila | null)?.codigo_postal as string) ?? null,
    colonia: ((fila.candidato_ubicacion as Fila | null)?.colonia as string) ?? null,
    sector: (fila.sector as Cv["sector"]) ?? null,
    puestoDeseado: (fila.puesto_deseado as string | null) ?? null,
    tieneFoto: Boolean(fila.foto_path),
    fotoRuta: (fila.foto_path as string | null) ?? null,
    sinExperiencia: Boolean(fila.sin_experiencia),
    sueldoMin: (fila.sueldo_min as number | null) ?? null,
    sueldoMax: (fila.sueldo_max as number | null) ?? null,
    turnos: (fila.turnos as Cv["turnos"]) ?? [],
    disponibilidad: (fila.disponibilidad as Cv["disponibilidad"]) ?? null,
    trasladoMin: (fila.traslado_min as number | null) ?? null,
    habilidades: (fila.habilidades as string[]) ?? [],
    idiomas: (fila.idiomas as string[]) ?? [],
    resumen: (fila.resumen as string | null) ?? null,
    camposSector: camposDelSector((fila.sector as Cv["sector"]) ?? null, fila.campos_sector),
    diseno: (fila.diseno as Cv["diseno"]) ?? "clasico",
    visible: fila.visible !== false,
    experiencias: lista(fila.experiencias)
      .map((e) => ({
        id: e.id as string,
        puesto: e.puesto as string,
        empresa: e.empresa as string,
        inicio: fecha(e.inicio) as string,
        fin: fecha(e.fin),
        actividades: (e.actividades as string | null) ?? null,
      }))
      .sort(
        (a, b) =>
          (a.fin === null ? -1 : 0) - (b.fin === null ? -1 : 0) || b.inicio.localeCompare(a.inicio),
      ),
    formaciones: lista(fila.formaciones).map((f) => ({
      id: f.id as string,
      grado: f.grado as Formacion["grado"],
      escuela: f.escuela as string,
      carrera: (f.carrera as string | null) ?? null,
      inicio: (f.inicio as number | null) ?? null,
      fin: (f.fin as number | null) ?? null,
      enCurso: Boolean(f.en_curso),
      cedula: (f.cedula as string | null) ?? null,
    })),
    certificaciones: lista(fila.certificaciones).map((c) => ({
      id: c.id as string,
      nombre: c.nombre as string,
      emisor: (c.emisor as string | null) ?? null,
      anio: (c.anio as number | null) ?? null,
    })),
  };
}

const SELECCION = `
  perfil_id, municipio, sector, puesto_deseado, foto_path, sin_experiencia,
  sueldo_min, sueldo_max, turnos, disponibilidad, traslado_min, habilidades, idiomas, resumen,
  campos_sector, diseno, visible,
  perfiles ( nombre ),
  candidato_contacto ( celular ),
  candidato_ubicacion ( codigo_postal, colonia ),
  experiencias ( id, puesto, empresa, inicio, fin, actividades ),
  formaciones ( id, grado, escuela, carrera, inicio, fin, en_curso, cedula ),
  certificaciones ( id, nombre, emisor, anio )
`;

export function crearRepositorioCv(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
): RepositorioCv {
  const correo = correoDelToken(sesion.tokenAcceso);

  return {
    async obtener(candidatoId) {
      const { data, error } = await cliente
        .from("candidatos")
        .select(SELECCION)
        .eq("perfil_id", candidatoId)
        .limit(LIMITE_RENGLONES, { referencedTable: "experiencias" })
        .limit(LIMITE_RENGLONES, { referencedTable: "formaciones" })
        .limit(LIMITE_RENGLONES, { referencedTable: "certificaciones" })
        .maybeSingle();
      if (error) fallo("obtener_cv", error);
      return data ? aCv(data as Fila, correo) : null;
    },

    async crear(candidatoId) {
      const { error } = await cliente
        .from("candidatos")
        .upsert({ perfil_id: candidatoId }, { onConflict: "perfil_id", ignoreDuplicates: true });
      // 23514: el disparador candidatos_rol_correcto no encontró un perfil con rol candidato.
      if (error?.code === "23514") throw new SinPerfilDeCandidato();
      if (error) fallo("crear_candidato", error);
    },

    async actualizarNombre(candidatoId, nombre) {
      // perfiles es de C; el usuario tiene permiso de cambiar solo su nombre (migración base).
      const { error } = await cliente.from("perfiles").update({ nombre }).eq("id", candidatoId);
      if (error) fallo("actualizar_nombre", error);
    },

    async actualizar(candidatoId, campos) {
      // El celular va en su propia tabla, aparte del CV que ven las empresas (D-062).
      if (campos.celular) {
        const { error } = await cliente
          .from("candidato_contacto")
          .upsert({ candidato_id: candidatoId, celular: campos.celular });
        if (error) fallo("actualizar_celular", error);
      }
      // Dónde vive va igual, en su tabla (D-132). Vacío se guarda como nulo: así se borra.
      if (campos.codigoPostal !== undefined || campos.colonia !== undefined) {
        const { error } = await cliente.from("candidato_ubicacion").upsert({
          candidato_id: candidatoId,
          codigo_postal: campos.codigoPostal,
          colonia: campos.colonia,
        });
        if (error) fallo("actualizar_ubicacion", error);
      }
      const columnas = aColumnas(campos);
      if (Object.keys(columnas).length === 0) return;
      const { error } = await cliente
        .from("candidatos")
        .update(columnas)
        .eq("perfil_id", candidatoId);
      if (error) fallo("actualizar_cv", error);
    },

    async contar(tipo, candidatoId) {
      const { count, error } = await cliente
        .from(tipo)
        .select("id", { count: "exact", head: true })
        .eq("candidato_id", candidatoId);
      if (error) fallo(`contar_${tipo}`, error);
      return count ?? 0;
    },

    async agregar(tipo, candidatoId, datos) {
      const { error } = await cliente
        .from(tipo)
        .insert({ candidato_id: candidatoId, ...renglonAColumnas(tipo, datos) });
      if (error) fallo(`agregar_${tipo}`, error);
    },

    async borrar(tipo, candidatoId, id) {
      const { data, error } = await cliente
        .from(tipo)
        .delete()
        .eq("id", id)
        .eq("candidato_id", candidatoId)
        .select("id");
      if (error) fallo(`borrar_${tipo}`, error);
      return data?.length ?? 0;
    },
  };
}
