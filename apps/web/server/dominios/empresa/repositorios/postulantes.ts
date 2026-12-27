import type { MotivoDescarte } from "@inarimex/esquemas";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";
import type {
  ContactoDePostulante,
  CvDePostulante,
  EstadoPostulacion,
  NotaInterna,
  PasoDelProceso,
  Postulante,
  RespuestaDescarte,
} from "../tipos";

/**
 * Bandeja de postulantes (RF-40 a RF-42) con el token de la empresa. RLS deja ver solo las
 * postulaciones a sus sucursales y el CV de quien se postuló y no se retiró (D-028, D-062). La tabla
 * `candidatos` no se lee directo porque trae el celular: se pide con `resumen_postulantes`,
 * `abrir_cv` y `contacto_de_postulante`. Los cambios de estado pasan por
 * `cambiar_estado_postulacion`: aquí nunca se escribe `estado`.
 */
export type RechazoCambio = "sin_permiso" | "transicion_invalida" | "nota_larga" | "solo_lectura";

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
  /** Abre el CV. La base anota quién lo abrió, para el registro del dueño. */
  cv(postulacionId: string): Promise<CvDePostulante | null>;
  /** Null mientras el candidato no confirme una entrevista. */
  contacto(postulacionId: string): Promise<ContactoDePostulante | null>;
  /** La foto del postulante. Storage solo la entrega si la empresa puede ver ese CV (D-028). */
  foto(ruta: string): Promise<{ bytes: ArrayBuffer; tipoMime: string } | null>;
  historial(postulacionId: string): Promise<PasoDelProceso[]>;
  cambiarEstado(
    postulacionId: string,
    a: EstadoPostulacion,
    nota: string | null,
  ): Promise<{ ok: true } | { ok: false; motivo: RechazoCambio }>;
  /** Si cumple las preguntas de descarte y qué contestó (RF-41). La respuesta esperada no sale. */
  descarte(
    vacanteId: string,
    candidatoId: string,
  ): Promise<{ cumple: boolean | null; respuestas: RespuestaDescarte[] }>;
  /** Guarda el motivo interno de descarte (RF-42); solo después de descartar. */
  guardarMotivoDescarte(postulacionId: string, motivo: MotivoDescarte): Promise<void>;
  /** El identificador del video en Stream, desde "En revisión" (RF-41, RN-16), o null. */
  video(postulacionId: string): Promise<string | null>;
  /** Notas internas del equipo sobre el proceso (RF-41). */
  notas(postulacionId: string, usuarioId: string): Promise<NotaInterna[]>;
  agregarNota(postulacionId: string, texto: string): Promise<void>;
  borrarNota(notaId: string): Promise<boolean>;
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

      const [resumen, perfiles, experiencias] = await Promise.all([
        cliente.rpc("resumen_postulantes", { p_vacante_id: vacanteId }),
        cliente.from("perfiles").select("id, nombre").in("id", ids),
        cliente
          .from("experiencias")
          .select("candidato_id, puesto, empresa, inicio, fin")
          .in("candidato_id", ids),
      ]);
      const errorCv = resumen.error ?? perfiles.error ?? experiencias.error;
      if (errorCv) fallo("listar_cv_postulantes", errorCv);
      const porId = new Map(((resumen.data ?? []) as Fila[]).map((c) => [c.perfil_id, c]));
      const nombres = new Map(((perfiles.data ?? []) as Fila[]).map((x) => [x.id, x.nombre]));
      const expsDe = Map.groupBy((experiencias.data ?? []) as Fila[], (e) => e.candidato_id);

      return filas.map((f) => {
        const c = porId.get(f.candidato_id);
        const exps = (expsDe.get(f.candidato_id) ?? [])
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
          nombre: (nombres.get(f.candidato_id) as string | null) ?? null,
          municipio: (c?.municipio as string | null) ?? null,
          puestoDeseado: (c?.puesto_deseado as string | null) ?? null,
          tieneFoto: Boolean(c?.foto_path),
          ultimaExperiencia: ultima ? `${ultima.puesto} en ${ultima.empresa}` : null,
          mesesExperiencia: exps.reduce((s, e) => s + mesesEntre(e.inicio, e.fin), 0),
          sinExperiencia: Boolean(c?.sin_experiencia),
          cumpleDescarte: (c?.cumple_descarte as boolean | null) ?? null,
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

    async cv(postulacionId) {
      const { data, error } = await cliente
        .rpc("abrir_cv", { p_postulacion_id: postulacionId })
        .maybeSingle();
      if (error) fallo("cv_postulante", error);
      if (!data) return null;
      const f = data as Fila;
      const id = f.perfil_id as string;
      const [perfil, experiencias, formaciones, certificaciones] = await Promise.all([
        cliente.from("perfiles").select("nombre").eq("id", id).maybeSingle(),
        cliente
          .from("experiencias")
          .select("puesto, empresa, inicio, fin, actividades")
          .eq("candidato_id", id),
        cliente.from("formaciones").select("grado, escuela, carrera").eq("candidato_id", id),
        cliente.from("certificaciones").select("nombre, emisor").eq("candidato_id", id),
      ]);
      const errorCv =
        perfil.error ?? experiencias.error ?? formaciones.error ?? certificaciones.error;
      if (errorCv) fallo("cv_postulante", errorCv);
      return {
        nombre: ((perfil.data as Fila | null)?.nombre as string | null) ?? null,
        sector: (f.sector as CvDePostulante["sector"]) ?? null,
        fotoRuta: (f.foto_path as string | null) ?? null,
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
    },

    async contacto(postulacionId) {
      const { data, error } = await cliente
        .rpc("contacto_de_postulante", { p_postulacion_id: postulacionId })
        .maybeSingle();
      if (error) fallo("contacto_postulante", error);
      if (!data) return null;
      const f = data as Fila;
      return {
        celular: (f.celular as string | null) ?? null,
        correo: (f.correo as string | null) ?? null,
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
      if (
        pista === "sin_permiso" ||
        pista === "transicion_invalida" ||
        pista === "nota_larga" ||
        pista === "solo_lectura"
      ) {
        return { ok: false, motivo: pista };
      }
      fallo("cambiar_estado", error);
    },

    async descarte(vacanteId, candidatoId) {
      // El resumen (una fila por postulante) trae cumple_descarte y las respuestas; aquí se toma la
      // del candidato. Las preguntas con su texto se leen aparte (la respuesta esperada no sale, D-041).
      const [resumen, preguntas] = await Promise.all([
        cliente.rpc("resumen_postulantes", { p_vacante_id: vacanteId }),
        cliente
          .from("preguntas_descarte")
          .select("id, orden, texto")
          .eq("vacante_id", vacanteId)
          .order("orden", { ascending: true }),
      ]);
      if (resumen.error) fallo("descarte_postulante", resumen.error);
      if (preguntas.error) fallo("preguntas_descarte", preguntas.error);
      const fila = ((resumen.data ?? []) as Fila[]).find((f) => f.perfil_id === candidatoId);
      const texto = new Map(
        ((preguntas.data ?? []) as Fila[]).map((p) => [p.id as string, p.texto as string]),
      );
      const crudas =
        (fila?.respuestas_descarte as { pregunta_id: string; respuesta: boolean }[] | null) ?? [];
      const respuestas: RespuestaDescarte[] = crudas
        .map((r) => ({ pregunta: texto.get(r.pregunta_id) ?? "", respuesta: Boolean(r.respuesta) }))
        .filter((r) => r.pregunta !== "");
      return { cumple: (fila?.cumple_descarte as boolean | null) ?? null, respuestas };
    },

    async guardarMotivoDescarte(postulacionId, motivo) {
      const { error } = await cliente
        .from("postulacion_descartes")
        .upsert({ postulacion_id: postulacionId, motivo }, { onConflict: "postulacion_id" });
      if (error) fallo("guardar_motivo_descarte", error);
    },

    async video(postulacionId) {
      const { data, error } = await cliente.rpc("video_de_postulacion", {
        p_postulacion_id: postulacionId,
      });
      if (error) fallo("video_postulante", error);
      return (data as string | null) ?? null;
    },

    async notas(postulacionId, usuarioId) {
      const { data, error } = await cliente
        .from("notas_internas")
        .select("id, texto, autor_id, creado_en")
        .eq("postulacion_id", postulacionId)
        .order("creado_en", { ascending: true });
      if (error) fallo("notas_internas", error);
      const filas = (data ?? []) as Fila[];
      const autores = [...new Set(filas.map((f) => f.autor_id as string | null).filter(Boolean))];
      const nombres = new Map<string, string | null>();
      if (autores.length > 0) {
        const { data: perfiles } = await cliente
          .from("perfiles")
          .select("id, nombre")
          .in("id", autores as string[]);
        for (const p of (perfiles ?? []) as Fila[])
          nombres.set(p.id as string, p.nombre as string | null);
      }
      return filas.map((f) => ({
        id: f.id as string,
        texto: f.texto as string,
        autor: f.autor_id ? (nombres.get(f.autor_id as string) ?? null) : null,
        mia: f.autor_id === usuarioId,
        creadoEn: f.creado_en as string,
      }));
    },

    async agregarNota(postulacionId, texto) {
      const { error } = await cliente
        .from("notas_internas")
        .insert({ postulacion_id: postulacionId, texto });
      if (error) fallo("agregar_nota", error);
    },

    async borrarNota(notaId) {
      const { error, count } = await cliente
        .from("notas_internas")
        .delete({ count: "exact" })
        .eq("id", notaId);
      if (error) fallo("borrar_nota", error);
      return (count ?? 0) > 0;
    },
  };
}
