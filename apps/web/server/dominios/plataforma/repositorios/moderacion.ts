import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";
import { type ConEmpresa, fallo, ResolucionRechazada } from "./verificacion";

export type TipoModeracion = "vacante" | "cambio";

export type EnModeracion = {
  tipo: TipoModeracion;
  id: string;
  empresaId: string;
  empresa: string;
  detalle: string;
  /** Desde cuándo espera. */
  desde: string;
};

type Comun = { empresaId: string; empresa: string; sucursal: string | null };

export type VacanteEnRevision = Comun & {
  actualizadoEn: string;
  titulo: string;
  sector: "salud" | "restaurantes" | "escuelas";
  area: string | null;
  plazas: number;
  descripcion: string | null;
  sueldoMin: number | null;
  sueldoMax: number | null;
  jornada: string;
  horasSemana: number | null;
  turno: "matutino" | "vespertino" | "nocturno" | "mixto" | "fines_de_semana" | null;
  horario: string | null;
  contrato: "planta" | "temporal" | "por_proyecto" | "honorarios" | null;
  prestaciones: string[];
  municipio: string | null;
  direccion: string | null;
  escolaridad: string | null;
  habilidades: string[];
  accesibilidad: string[];
  preguntaVideo: string | null;
  preguntas: string[];
};

export type CambioEnRevision = Comun & {
  creadoEn: string;
  que: "vacante" | "sucursal";
  nombre: string;
  /** Cómo está hoy cada dato que piden cambiar. */
  antes: Record<string, unknown>;
  ahora: Record<string, unknown>;
};

/** Con el token del administrador: RLS exige su segundo factor. */
export type RepositorioModeracion = {
  vacantesEnRevision(): Promise<EnModeracion[]>;
  cambiosPendientes(): Promise<EnModeracion[]>;
  /** Null si ya no espera decisión. */
  vacante(id: string): Promise<VacanteEnRevision | null>;
  cambio(id: string): Promise<CambioEnRevision | null>;
  resolverVacante(id: string, version: string, aprobar: boolean, nota: string): Promise<void>;
  resolverCambio(id: string, aprobar: boolean, nota: string): Promise<void>;
};

const MAXIMO_EN_COLA = 100;
const EMPRESA = "organizaciones!inner(nombre_comercial)";

type Sucursal = Record<string, unknown> & {
  nombre_corto: string | null;
  nombre_propio: string | null;
  estado: string;
};
type FilaCambio = ConEmpresa & {
  id: string;
  organizacion_id: string;
  creado_en: string;
  datos: Record<string, unknown>;
  vacantes: (Record<string, unknown> & { titulo: string; estado: string }) | null;
  sucursales: Sucursal | null;
};

const nombreDe = (s: Sucursal | null) => s?.nombre_propio ?? s?.nombre_corto ?? null;

/** Si cerraron la vacante o la sucursal, su cambio ya no importa. Igual en privado.pendientes_admin(). */
const sigueVivo = (c: FilaCambio) =>
  c.vacantes
    ? ["publicada", "pausada"].includes(c.vacantes.estado)
    : c.sucursales?.estado === "activa";

export function crearRepositorioModeracion(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
): RepositorioModeracion {
  const cambios = () =>
    cliente
      .from("cambios_por_revisar")
      .select(
        `id, organizacion_id, creado_en, datos, ${EMPRESA},
         vacantes(titulo, descripcion, sueldo_min, sueldo_max, direccion, municipio, campos_sector, estado),
         sucursales(nombre_corto, nombre_propio, domicilio, municipio, cp, latitud, longitud, estado)`,
      )
      .eq("estado", "pendiente");

  return {
    async vacantesEnRevision() {
      const { data, error } = await cliente
        .from("vacantes")
        .select(`id, organizacion_id, titulo, enviada_a_revision_en, actualizado_en, ${EMPRESA}`)
        .eq("estado", "en_revision")
        .order("enviada_a_revision_en", { ascending: true })
        .limit(MAXIMO_EN_COLA);
      if (error) fallo("cola_vacantes", error);
      return (data ?? []).map((v) => ({
        tipo: "vacante" as const,
        id: v.id,
        empresaId: v.organizacion_id,
        empresa: (v as unknown as ConEmpresa).organizaciones.nombre_comercial,
        detalle: v.titulo,
        desde: v.enviada_a_revision_en ?? v.actualizado_en,
      }));
    },

    async cambiosPendientes() {
      const { data, error } = await cambios()
        .order("creado_en", { ascending: true })
        .limit(MAXIMO_EN_COLA);
      if (error) fallo("cola_cambios", error);
      return (data as unknown as FilaCambio[]).filter(sigueVivo).map((c) => ({
        tipo: "cambio" as const,
        id: c.id,
        empresaId: c.organizacion_id,
        empresa: c.organizaciones.nombre_comercial,
        detalle: c.vacantes?.titulo ?? `Sucursal ${nombreDe(c.sucursales) ?? ""}`.trim(),
        desde: c.creado_en,
      }));
    },

    async vacante(id) {
      const { data, error } = await cliente
        .from("vacantes")
        .select(
          `organizacion_id, actualizado_en, titulo, sector, area, plazas, descripcion, sueldo_min,
           sueldo_max, jornada, horas_semana, turno, horario, contrato, prestaciones, municipio,
           direccion, escolaridad_min, habilidades, accesibilidad, pregunta_video, ${EMPRESA},
           sucursales!vacantes_sucursal_fkey(nombre_corto, nombre_propio, estado),
           preguntas_descarte(texto, orden)`,
        )
        .eq("id", id)
        .eq("estado", "en_revision")
        .maybeSingle();
      if (error) fallo("leer_vacante", error);
      if (!data) return null;
      const v = data as unknown as ConEmpresa & {
        sucursales: Sucursal | null;
        preguntas_descarte: { texto: string; orden: number }[];
      };
      return {
        empresaId: data.organizacion_id,
        empresa: v.organizaciones.nombre_comercial,
        sucursal: nombreDe(v.sucursales),
        actualizadoEn: data.actualizado_en,
        titulo: data.titulo,
        sector: data.sector,
        area: data.area,
        plazas: data.plazas,
        descripcion: data.descripcion,
        sueldoMin: data.sueldo_min,
        sueldoMax: data.sueldo_max,
        jornada: data.jornada,
        horasSemana: data.horas_semana,
        turno: data.turno,
        horario: data.horario,
        contrato: data.contrato,
        prestaciones: data.prestaciones,
        municipio: data.municipio,
        direccion: data.direccion,
        escolaridad: data.escolaridad_min,
        habilidades: data.habilidades,
        accesibilidad: data.accesibilidad,
        preguntaVideo: data.pregunta_video,
        preguntas: v.preguntas_descarte.sort((a, b) => a.orden - b.orden).map((p) => p.texto),
      };
    },

    async cambio(id) {
      const { data, error } = await cambios().eq("id", id).maybeSingle();
      if (error) fallo("leer_cambio", error);
      const c = data as unknown as FilaCambio | null;
      if (!c || !sigueVivo(c)) return null;
      const actual: Record<string, unknown> = c.vacantes ?? c.sucursales ?? {};
      return {
        empresaId: c.organizacion_id,
        empresa: c.organizaciones.nombre_comercial,
        sucursal: nombreDe(c.sucursales),
        creadoEn: c.creado_en,
        que: c.vacantes ? "vacante" : "sucursal",
        nombre: c.vacantes?.titulo ?? nombreDe(c.sucursales) ?? "Sucursal",
        antes: Object.fromEntries(Object.keys(c.datos).map((k) => [k, actual[k] ?? null])),
        ahora: c.datos,
      };
    },

    async resolverVacante(id, version, aprobar, nota) {
      const { error } = await cliente.rpc("resolver_vacante", {
        p_id: id,
        p_version: version,
        p_aprobar: aprobar,
        p_nota: nota || null,
      });
      if (error) fallo("resolver_vacante", error);
    },

    async resolverCambio(id, aprobar, nota) {
      const { error } = await cliente.rpc("resolver_cambio", {
        p_id: id,
        p_aprobar: aprobar,
        p_nota: nota || null,
      });
      // Ediciones que por separado estaban bien y juntas no, por ejemplo un sueldo mínimo mayor al máximo.
      if (error?.code === "23514" && !error.hint) throw new ResolucionRechazada("no_se_aplica");
      if (error) fallo("resolver_cambio", error);
    },
  };
}
