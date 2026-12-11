import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";
import type { CvDePostulante, EstadoPostulacion, PasoDelProceso, Postulante } from "../tipos";

/**
 * Bandeja de postulantes (RF-40 a RF-42) con el token de la empresa. RLS deja ver solo las
 * postulaciones a sus vacantes (D-026) y el CV de quien se postuló y no se retiró (D-028). Los
 * cambios de estado pasan por `cambiar_estado_postulacion`: aquí nunca se escribe `estado`.
 */
export type RechazoCambio = "sin_permiso" | "transicion_invalida" | "nota_larga";

export type RepositorioPostulantes = {
  deVacante(vacanteId: string): Promise<Postulante[]>;
  contarPorVacante(vacanteIds: string[]): Promise<Record<string, number>>;
  obtener(postulacionId: string): Promise<
    | (Pick<
        Postulante,
        "postulacionId" | "candidatoId" | "estado" | "coincidencia" | "postuladoEn"
      > & {
        vacanteId: string;
      })
    | null
  >;
  cv(candidatoId: string): Promise<CvDePostulante | null>;
  /** La foto del postulante. Storage solo la entrega si la empresa puede ver ese CV (D-028). */
  foto(ruta: string): Promise<{ bytes: ArrayBuffer; tipoMime: string } | null>;
  historial(postulacionId: string): Promise<PasoDelProceso[]>;
  cambiarEstado(
    postulacionId: string,
    a: EstadoPostulacion,
    nota: string | null,
  ): Promise<{ ok: true } | { ok: false; motivo: RechazoCambio }>;
};

type Fila = Record<string, unknown>;

function fallo(operacion: string, error: { code?: string }): never {
  console.error("empresa_postulantes_fallo", { operacion, codigo: error.code });
  throw new Error(`Falló ${operacion}`);
}

/** Meses entre dos fechas "AAAA-MM-DD" por año y mes (como la coincidencia de A). */
export function mesesEntre(inicio: string, fin: string | null, hoy = new Date()): number {
  const [ai, mi] = inicio.split("-").map(Number);
  const [af, mf] = fin ? fin.split("-").map(Number) : [hoy.getFullYear(), hoy.getMonth() + 1];
  if (!ai || !mi || !af || !mf) return 0;
  return Math.max(0, (af - ai) * 12 + (mf - mi));
}

export function crearRepositorioPostulantes(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
): RepositorioPostulantes {
  return {
    async deVacante(vacanteId) {
      // Las retiradas no se listan: la empresa ya no puede ver ese CV (D-028).
      const { data: postulaciones, error } = await cliente
        .from("postulaciones")
        .select("id, candidato_id, estado, coincidencia, creado_en")
        .eq("vacante_id", vacanteId)
        .neq("estado", "retirada")
        .order("coincidencia", { ascending: false })
        .order("creado_en", { ascending: true })
        .limit(500);
      if (error) fallo("listar_postulantes", error);
      const filas = (postulaciones ?? []) as Fila[];
      const ids = filas.map((f) => f.candidato_id as string);
      if (ids.length === 0) return [];

      const { data: candidatos, error: errorCv } = await cliente
        .from("candidatos")
        .select(
          "perfil_id, municipio, puesto_deseado, foto_path, sin_experiencia, perfiles ( nombre ), experiencias ( puesto, empresa, inicio, fin )",
        )
        .in("perfil_id", ids);
      if (errorCv) fallo("listar_cv_postulantes", errorCv);
      const porId = new Map(((candidatos ?? []) as Fila[]).map((c) => [c.perfil_id as string, c]));

      return filas.map((f) => {
        const c = porId.get(f.candidato_id as string);
        const exps = ((c?.experiencias as Fila[] | undefined) ?? [])
          .map((e) => ({
            puesto: e.puesto as string,
            empresa: e.empresa as string,
            inicio: e.inicio as string,
            fin: (e.fin as string | null) ?? null,
          }))
          .sort(
            (a, b) =>
              (b.fin ?? "9999").localeCompare(a.fin ?? "9999") || b.inicio.localeCompare(a.inicio),
          );
        const ultima = exps[0];
        return {
          postulacionId: f.id as string,
          candidatoId: f.candidato_id as string,
          estado: f.estado as EstadoPostulacion,
          coincidencia: f.coincidencia as number,
          postuladoEn: f.creado_en as string,
          nombre: ((c?.perfiles as Fila | null)?.nombre as string | null) ?? null,
          municipio: (c?.municipio as string | null) ?? null,
          puestoDeseado: (c?.puesto_deseado as string | null) ?? null,
          tieneFoto: Boolean(c?.foto_path),
          ultimaExperiencia: ultima ? `${ultima.puesto} en ${ultima.empresa}` : null,
          mesesExperiencia: exps.reduce((s, e) => s + mesesEntre(e.inicio, e.fin), 0),
          sinExperiencia: Boolean(c?.sin_experiencia),
        };
      });
    },

    async contarPorVacante(vacanteIds) {
      if (vacanteIds.length === 0) return {};
      const { data, error } = await cliente
        .from("postulaciones")
        .select("vacante_id")
        .in("vacante_id", vacanteIds)
        .neq("estado", "retirada");
      if (error) fallo("contar_postulantes", error);
      const cuenta: Record<string, number> = {};
      for (const f of (data ?? []) as Fila[]) {
        const id = f.vacante_id as string;
        cuenta[id] = (cuenta[id] ?? 0) + 1;
      }
      return cuenta;
    },

    async obtener(postulacionId) {
      const { data, error } = await cliente
        .from("postulaciones")
        .select("id, candidato_id, vacante_id, estado, coincidencia, creado_en")
        .eq("id", postulacionId)
        .neq("estado", "retirada")
        .maybeSingle();
      if (error) fallo("obtener_postulacion", error);
      if (!data) return null;
      return {
        postulacionId: data.id as string,
        candidatoId: data.candidato_id as string,
        vacanteId: data.vacante_id as string,
        estado: data.estado as EstadoPostulacion,
        coincidencia: data.coincidencia as number,
        postuladoEn: data.creado_en as string,
      };
    },

    async cv(candidatoId) {
      const { data, error } = await cliente
        .from("candidatos")
        .select(
          `celular, sector, foto_path, municipio, puesto_deseado, resumen, sueldo_min, sueldo_max, turnos, habilidades,
           idiomas, sin_experiencia, perfiles ( nombre ),
           experiencias ( puesto, empresa, inicio, fin, actividades ),
           formaciones ( grado, escuela, carrera ),
           certificaciones ( nombre, emisor )`,
        )
        .eq("perfil_id", candidatoId)
        .maybeSingle();
      if (error) fallo("cv_postulante", error);
      if (!data) return null;
      const f = data as Fila;
      return {
        nombre: ((f.perfiles as Fila | null)?.nombre as string | null) ?? null,
        sector: (f.sector as CvDePostulante["sector"]) ?? null,
        fotoRuta: (f.foto_path as string | null) ?? null,
        celular: (f.celular as string | null) ?? null,
        municipio: (f.municipio as string | null) ?? null,
        puestoDeseado: (f.puesto_deseado as string | null) ?? null,
        resumen: (f.resumen as string | null) ?? null,
        sueldoMin: (f.sueldo_min as number | null) ?? null,
        sueldoMax: (f.sueldo_max as number | null) ?? null,
        turnos: (f.turnos as CvDePostulante["turnos"]) ?? [],
        habilidades: (f.habilidades as string[]) ?? [],
        idiomas: (f.idiomas as string[]) ?? [],
        sinExperiencia: Boolean(f.sin_experiencia),
        experiencias: ((f.experiencias as Fila[]) ?? [])
          .map((e) => ({
            puesto: e.puesto as string,
            empresa: e.empresa as string,
            inicio: e.inicio as string,
            fin: (e.fin as string | null) ?? null,
            actividades: (e.actividades as string | null) ?? null,
          }))
          .sort((a, b) => b.inicio.localeCompare(a.inicio)),
        formaciones: ((f.formaciones as Fila[]) ?? []).map((x) => ({
          grado: x.grado as CvDePostulante["formaciones"][number]["grado"],
          escuela: x.escuela as string,
          carrera: (x.carrera as string | null) ?? null,
        })),
        certificaciones: ((f.certificaciones as Fila[]) ?? []).map((x) => ({
          nombre: x.nombre as string,
          emisor: (x.emisor as string | null) ?? null,
        })),
      };
    },

    async foto(ruta) {
      const { data, error } = await cliente.storage.from("fotos-candidatos").download(ruta);
      if (error || !data) return null;
      return { bytes: await data.arrayBuffer(), tipoMime: data.type || "image/webp" };
    },

    async historial(postulacionId) {
      const { data, error } = await cliente
        .from("postulacion_eventos")
        .select("a_estado, nota, creado_en")
        .eq("postulacion_id", postulacionId)
        .order("creado_en", { ascending: true })
        .order("id", { ascending: true });
      if (error) fallo("historial_postulacion", error);
      return ((data ?? []) as Fila[]).map((e) => ({
        estado: e.a_estado as EstadoPostulacion,
        nota: (e.nota as string | null) ?? null,
        fecha: e.creado_en as string,
      }));
    },

    async cambiarEstado(postulacionId, a, nota) {
      const { error } = await cliente.rpc("cambiar_estado_postulacion", {
        p_postulacion_id: postulacionId,
        p_nuevo_estado: a,
        p_nota: nota,
      });
      if (!error) return { ok: true };
      const pista = error.hint as RechazoCambio | undefined;
      if (pista === "sin_permiso" || pista === "transicion_invalida" || pista === "nota_larga") {
        return { ok: false, motivo: pista };
      }
      fallo("cambiar_estado", error);
    },
  };
}
