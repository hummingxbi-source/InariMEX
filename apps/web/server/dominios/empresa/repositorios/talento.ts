import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";
import type { CvDePostulante, ResumenTalento } from "../tipos";

/**
 * Base de talentos (RF-45, RF-116) con el token de la empresa. Buscar da resúmenes sin contacto;
 * abrir el CV completo gasta del límite del plan (`abrir_cv_de_la_base`). Guardar, quitar e invitar
 * pasan por sus funciones (Fase 0 y la migración de talento). La tabla `candidatos` no se lee directo.
 */
export type FiltrosTalento = {
  texto?: string;
  sector?: string;
  municipio?: string;
  turno?: string;
  sueldoHasta?: number;
  pagina?: number;
};

export type RechazoVerCv = "sin_permiso" | "tope_diario" | "tope_de_prueba";
export type RechazoInvitar =
  | "sin_permiso"
  | "vacante_no_disponible"
  | "ya_invitado"
  | "tope_diario"
  | "tope_del_candidato";

export type RepositorioTalento = {
  buscar(filtros: FiltrosTalento): Promise<ResumenTalento[]>;
  verCv(
    candidatoId: string,
  ): Promise<{ ok: true; cv: CvDePostulante } | { ok: false; motivo: RechazoVerCv }>;
  guardar(candidatoId: string, vacanteId?: string): Promise<boolean>;
  quitar(candidatoId: string): Promise<void>;
  invitar(
    vacanteId: string,
    candidatoId: string,
  ): Promise<{ ok: true } | { ok: false; motivo: RechazoInvitar }>;
  /** Vacantes publicadas y vigentes de la empresa, para el selector de "Invitar". */
  vacantesParaInvitar(): Promise<{ id: string; titulo: string }[]>;
};

type Fila = Record<string, unknown>;

function fallo(operacion: string, error: { code?: string }): never {
  console.error("empresa_talento_fallo", { operacion, codigo: error.code });
  throw new Error(`Falló ${operacion}`);
}

export function crearRepositorioTalento(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
): RepositorioTalento {
  return {
    async buscar({ texto, sector, municipio, turno, sueldoHasta, pagina }) {
      const { data, error } = await cliente.rpc("buscar_talento", {
        p_texto: texto ?? null,
        p_sector: sector ?? null,
        p_municipio: municipio ?? null,
        p_turno: turno ?? null,
        p_sueldo_hasta: sueldoHasta ?? null,
        p_pagina: pagina ?? 0,
      });
      if (error) fallo("buscar_talento", error);
      return ((data ?? []) as Fila[]).map((c) => ({
        candidatoId: c.perfil_id as string,
        nombre: (c.nombre as string | null) ?? null,
        municipio: (c.municipio as string | null) ?? null,
        puestoDeseado: (c.puesto_deseado as string | null) ?? null,
        sector: (c.sector as ResumenTalento["sector"]) ?? null,
        sinExperiencia: Boolean(c.sin_experiencia),
        sueldoMin: (c.sueldo_min as number | null) ?? null,
        sueldoMax: (c.sueldo_max as number | null) ?? null,
        turnos: (c.turnos as ResumenTalento["turnos"]) ?? [],
        habilidades: (c.habilidades as string[]) ?? [],
        disponibilidad: (c.disponibilidad as string | null) ?? null,
        cumple: Boolean(c.cumple),
        guardado: Boolean(c.guardado),
        yaAbierto: Boolean(c.ya_abierto),
      }));
    },

    async verCv(candidatoId) {
      const { data, error } = await cliente
        .rpc("abrir_cv_de_la_base", { p_candidato_id: candidatoId })
        .maybeSingle();
      if (error) {
        const pista = error.hint as RechazoVerCv | undefined;
        if (pista === "sin_permiso" || pista === "tope_diario" || pista === "tope_de_prueba") {
          return { ok: false, motivo: pista };
        }
        fallo("abrir_cv_de_la_base", error);
      }
      if (!data) return { ok: false, motivo: "sin_permiso" };
      const f = data as Fila;
      const [perfil, experiencias, formaciones, certificaciones] = await Promise.all([
        cliente.from("perfiles").select("nombre").eq("id", candidatoId).maybeSingle(),
        cliente
          .from("experiencias")
          .select("puesto, empresa, inicio, fin, actividades")
          .eq("candidato_id", candidatoId),
        cliente
          .from("formaciones")
          .select("grado, escuela, carrera")
          .eq("candidato_id", candidatoId),
        cliente.from("certificaciones").select("nombre, emisor").eq("candidato_id", candidatoId),
      ]);
      const err = perfil.error ?? experiencias.error ?? formaciones.error ?? certificaciones.error;
      if (err) fallo("cv_de_talento", err);
      const cv: CvDePostulante = {
        nombre: ((perfil.data as Fila | null)?.nombre as string | null) ?? null,
        sector: (f.sector as CvDePostulante["sector"]) ?? null,
        fotoRuta: null,
        municipio: (f.municipio as string | null) ?? null,
        puestoDeseado: (f.puesto_deseado as string | null) ?? null,
        resumen: (f.resumen as string | null) ?? null,
        sueldoMin: (f.sueldo_min as number | null) ?? null,
        sueldoMax: (f.sueldo_max as number | null) ?? null,
        turnos: (f.turnos as CvDePostulante["turnos"]) ?? [],
        habilidades: (f.habilidades as string[]) ?? [],
        idiomas: (f.idiomas as string[]) ?? [],
        sinExperiencia: Boolean(f.sin_experiencia),
        experiencias: ((experiencias.data ?? []) as Fila[])
          .map((e) => ({
            puesto: e.puesto as string,
            empresa: e.empresa as string,
            inicio: e.inicio as string,
            fin: (e.fin as string | null) ?? null,
            actividades: (e.actividades as string | null) ?? null,
          }))
          .sort((a, b) => b.inicio.localeCompare(a.inicio)),
        formaciones: ((formaciones.data ?? []) as Fila[]).map((x) => ({
          grado: x.grado as CvDePostulante["formaciones"][number]["grado"],
          escuela: x.escuela as string,
          carrera: (x.carrera as string | null) ?? null,
        })),
        certificaciones: ((certificaciones.data ?? []) as Fila[]).map((x) => ({
          nombre: x.nombre as string,
          emisor: (x.emisor as string | null) ?? null,
        })),
      };
      return { ok: true, cv };
    },

    async guardar(candidatoId, vacanteId) {
      const { error } = await cliente.rpc("guardar_en_talento", {
        p_candidato_id: candidatoId,
        p_vacante_id: vacanteId ?? null,
      });
      if (error) {
        if (error.hint === "sin_permiso" || error.hint === "sin_sucursal") return false;
        fallo("guardar_en_talento", error);
      }
      return true;
    },

    async quitar(candidatoId) {
      const { error } = await cliente.rpc("quitar_de_talento", { p_candidato_id: candidatoId });
      if (error) fallo("quitar_de_talento", error);
    },

    async invitar(vacanteId, candidatoId) {
      const { error } = await cliente.rpc("invitar_candidato", {
        p_vacante_id: vacanteId,
        p_candidato_id: candidatoId,
      });
      if (!error) return { ok: true };
      const pista = error.hint as RechazoInvitar | undefined;
      if (
        pista === "sin_permiso" ||
        pista === "vacante_no_disponible" ||
        pista === "ya_invitado" ||
        pista === "tope_diario" ||
        pista === "tope_del_candidato"
      ) {
        return { ok: false, motivo: pista };
      }
      fallo("invitar_candidato", error);
    },

    async vacantesParaInvitar() {
      const { data, error } = await cliente
        .from("vacantes")
        .select("id, titulo, estado, vence_en")
        .eq("estado", "publicada")
        .gt("vence_en", new Date().toISOString())
        .order("publicada_en", { ascending: false })
        .limit(50);
      if (error) fallo("vacantes_para_invitar", error);
      return ((data ?? []) as Fila[]).map((v) => ({
        id: v.id as string,
        titulo: v.titulo as string,
      }));
    },
  };
}
