import type { DatosDescartar, DatosMoverPostulante, MotivoDescarte } from "@inarimex/esquemas";
import { EntradaInvalida, NoEncontrado } from "../../../nucleo";
import { mesesEntre, type RepositorioPostulantes } from "../repositorios/postulantes";
import type {
  ContactoDePostulante,
  CvDePostulante,
  EstadoPostulacion,
  NotaInterna,
  PasoDelProceso,
  Postulante,
  RespuestaDescarte,
  Vacante,
} from "../tipos";

/**
 * RF-40 Bandeja por vacante, RF-41 Ver postulante y RF-42 Mover en el embudo (Parte B), sobre
 * las funciones de C (D-026, D-028). La base valida quién y la transición; aquí se revisa antes
 * para dar un mensaje claro y se marca "vista" al abrir (D-026).
 * PENDIENTE: filtro "Solo quienes cumplen" (RN-15, falta descarte), video (RN-16), distancia
 * (catálogo de C), notas internas (RF-41), mover varios a la vez y agendar entrevista (RF-43).
 */
export type DependenciasPostulantes = {
  repo: RepositorioPostulantes;
  /** La vacante, solo si es de la empresa de la sesión (si no, NoEncontrado). */
  vacantePropia: (usuarioId: string, vacanteId: string) => Promise<Vacante>;
};

export const PESTANAS = [
  "nuevos",
  "en_revision",
  "entrevista",
  "contratados",
  "descartados",
] as const;
export type Pestana = (typeof PESTANAS)[number];

const ESTADOS_DE: Record<Pestana, EstadoPostulacion[]> = {
  nuevos: ["enviada", "vista"],
  en_revision: ["en_revision"],
  entrevista: ["entrevista"],
  contratados: ["contratado"],
  descartados: ["descartado"],
};

export const pestanaDe = (estado: EstadoPostulacion): Pestana | null =>
  PESTANAS.find((p) => ESTADOS_DE[p].includes(estado)) ?? null;

/** El siguiente paso del embudo, paso a paso como en D-026. */
type Avance = Exclude<DatosMoverPostulante["a"], "descartado">;

const SIGUIENTE: Partial<Record<EstadoPostulacion, Avance>> = {
  vista: "en_revision",
  en_revision: "entrevista",
  entrevista: "contratado",
};

export type Siguientes = { avanzar: Avance | null; puedeDescartar: boolean };

export function siguientes(estado: EstadoPostulacion): Siguientes {
  return {
    avanzar: SIGUIENTE[estado] ?? null,
    puedeDescartar: ["enviada", "vista", "en_revision", "entrevista"].includes(estado),
  };
}

export type Bandeja = {
  vacante: Pick<Vacante, "id" | "titulo">;
  cuentas: Record<Pestana, number>;
  postulantes: Record<Pestana, Postulante[]>;
};

export type VacanteDelDetalle = Pick<
  Vacante,
  | "id"
  | "titulo"
  | "sector"
  | "municipio"
  | "turno"
  | "sueldoMin"
  | "sueldoMax"
  | "experienciaMinMeses"
>;

export type DetallePostulante = {
  vacante: VacanteDelDetalle;
  postulacion: Pick<Postulante, "postulacionId" | "estado" | "coincidencia" | "postuladoEn">;
  cv: CvDePostulante;
  /** Null hasta que el candidato confirme una entrevista (RN-29). */
  contacto: ContactoDePostulante | null;
  historial: PasoDelProceso[];
  siguientes: Siguientes;
  /** RN-15: si cumple las preguntas de descarte y qué contestó (RF-41). */
  descarte: { cumple: boolean | null; respuestas: RespuestaDescarte[] };
  /** Id del video en Stream desde "En revisión" (RF-41), o null. */
  videoUid: string | null;
  /** Notas internas del equipo (RF-41). */
  notas: NotaInterna[];
};

export function crearServicioPostulantes({ repo, vacantePropia }: DependenciasPostulantes) {
  async function propia(usuarioId: string, vacanteId: string, postulacionId: string) {
    const [vacante, p] = await Promise.all([
      vacantePropia(usuarioId, vacanteId),
      repo.obtener(postulacionId),
    ]);
    if (!p || p.vacanteId !== vacante.id) throw new NoEncontrado();
    return { vacante, p };
  }

  return {
    async bandeja(usuarioId: string, vacanteId: string): Promise<Bandeja> {
      const vacante = await vacantePropia(usuarioId, vacanteId);
      const todos = await repo.deVacante(vacante.id);
      const postulantes = Object.fromEntries(
        PESTANAS.map((p) => [p, todos.filter((x) => pestanaDe(x.estado) === p)]),
      ) as Record<Pestana, Postulante[]>;
      const cuentas = Object.fromEntries(PESTANAS.map((p) => [p, postulantes[p].length])) as Record<
        Pestana,
        number
      >;
      return { vacante: { id: vacante.id, titulo: vacante.titulo }, cuentas, postulantes };
    },

    /** Cuántos postulantes tiene cada vacante (sin las retiradas), para "Mis vacantes". */
    async contar(vacanteIds: string[]): Promise<Record<string, number>> {
      return repo.contarPorVacante(vacanteIds);
    },

    /** Abre al postulante. Si era nuevo, queda como "vista" y el candidato lo ve en su proceso. */
    async ver(
      usuarioId: string,
      vacanteId: string,
      postulacionId: string,
    ): Promise<DetallePostulante> {
      const { vacante, p } = await propia(usuarioId, vacanteId, postulacionId);
      let estado = p.estado;
      if (estado === "enviada") {
        const r = await repo.cambiarEstado(p.postulacionId, "vista", null);
        if (r.ok) estado = "vista";
      }
      const [cv, contacto, historial, descarte, videoUid, notas] = await Promise.all([
        repo.cv(p.postulacionId),
        repo.contacto(p.postulacionId),
        repo.historial(p.postulacionId),
        repo.descarte(vacante.id, p.candidatoId),
        repo.video(p.postulacionId),
        repo.notas(p.postulacionId, usuarioId),
      ]);
      if (!cv) throw new NoEncontrado();
      return {
        vacante: {
          id: vacante.id,
          titulo: vacante.titulo,
          sector: vacante.sector,
          municipio: vacante.municipio,
          turno: vacante.turno,
          sueldoMin: vacante.sueldoMin,
          sueldoMax: vacante.sueldoMax,
          experienciaMinMeses: vacante.experienciaMinMeses,
        },
        postulacion: {
          postulacionId: p.postulacionId,
          estado,
          coincidencia: p.coincidencia,
          postuladoEn: p.postuladoEn,
        },
        cv,
        contacto,
        historial,
        siguientes: siguientes(estado),
        descarte,
        videoUid,
        notas,
      };
    },

    /** La foto del postulante, solo de una postulación a una vacante propia (RF-41). */
    async foto(usuarioId: string, vacanteId: string, postulacionId: string) {
      const { p } = await propia(usuarioId, vacanteId, postulacionId);
      const cv = await repo.cv(p.postulacionId);
      if (!cv?.fotoRuta) throw new NoEncontrado();
      const foto = await repo.foto(cv.fotoRuta);
      if (!foto) throw new NoEncontrado();
      return foto;
    },

    /** Mueve al postulante (RF-42). Devuelve el estado nuevo. */
    async mover(
      usuarioId: string,
      vacanteId: string,
      postulacionId: string,
      datos: DatosMoverPostulante,
    ): Promise<EstadoPostulacion> {
      const { p } = await propia(usuarioId, vacanteId, postulacionId);
      const s = siguientes(p.estado);
      const permitido = datos.a === "descartado" ? s.puedeDescartar : s.avanzar === datos.a;
      if (!permitido) {
        throw new EntradaInvalida({
          formulario: "Ese cambio ya no se puede hacer. Recarga para ver cómo va el proceso.",
        });
      }
      const r = await repo.cambiarEstado(p.postulacionId, datos.a, datos.nota);
      if (r.ok) return datos.a;
      if (r.motivo === "nota_larga") {
        throw new EntradaInvalida({ nota: "El mensaje puede tener hasta 500 caracteres" });
      }
      if (r.motivo === "transicion_invalida") {
        throw new EntradaInvalida({
          formulario: "Ese cambio ya no se puede hacer. Recarga para ver cómo va el proceso.",
        });
      }
      if (r.motivo === "solo_lectura") {
        throw new EntradaInvalida({
          formulario: "Tu plan terminó. Puedes ver a tus postulantes, pero ya no moverlos.",
        });
      }
      throw new NoEncontrado();
    },

    /**
     * Descartar a un postulante (RF-42): lo pasa a "descartado" con la nota que verá el candidato y,
     * aparte, guarda el motivo interno (opcional, lista cerrada; el candidato no lo ve).
     */
    async descartar(
      usuarioId: string,
      vacanteId: string,
      postulacionId: string,
      datos: DatosDescartar,
    ): Promise<void> {
      const { p } = await propia(usuarioId, vacanteId, postulacionId);
      if (!siguientes(p.estado).puedeDescartar) {
        throw new EntradaInvalida({
          formulario:
            "Ya no se puede descartar a esta persona. Recarga para ver cómo va el proceso.",
        });
      }
      const r = await repo.cambiarEstado(p.postulacionId, "descartado", datos.nota);
      if (!r.ok) {
        if (r.motivo === "solo_lectura") {
          throw new EntradaInvalida({
            formulario: "Tu plan terminó. Puedes ver a tus postulantes, pero ya no moverlos.",
          });
        }
        throw new EntradaInvalida({
          formulario: "Ese cambio ya no se puede hacer. Recarga para ver cómo va el proceso.",
        });
      }
      if (datos.motivo) await repo.guardarMotivoDescarte(p.postulacionId, datos.motivo);
    },

    /** Mover a varios a la vez (RF-42). Devuelve cuántos sí se movieron. */
    async moverVarios(
      usuarioId: string,
      vacanteId: string,
      postulacionIds: string[],
      datos:
        | { a: Exclude<DatosMoverPostulante["a"], "descartado">; motivo?: MotivoDescarte }
        | DatosDescartar,
    ): Promise<{ movidos: number; total: number }> {
      await vacantePropia(usuarioId, vacanteId);
      const esDescarte = "motivo" in datos && !("a" in datos);
      let movidos = 0;
      for (const id of [...new Set(postulacionIds)].slice(0, 100)) {
        const p = await repo.obtener(id);
        if (!p || p.vacanteId !== vacanteId) continue;
        if (esDescarte) {
          if (!siguientes(p.estado).puedeDescartar) continue;
          const d = datos as DatosDescartar;
          const r = await repo.cambiarEstado(id, "descartado", d.nota);
          if (!r.ok) continue;
          if (d.motivo) await repo.guardarMotivoDescarte(id, d.motivo);
        } else {
          const avance = (datos as { a: Exclude<DatosMoverPostulante["a"], "descartado"> }).a;
          if (siguientes(p.estado).avanzar !== avance) continue;
          const r = await repo.cambiarEstado(id, avance, null);
          if (!r.ok) continue;
        }
        movidos += 1;
      }
      return { movidos, total: postulacionIds.length };
    },

    /** Nota interna del equipo (RF-41). */
    async agregarNota(
      usuarioId: string,
      vacanteId: string,
      postulacionId: string,
      texto: string,
    ): Promise<void> {
      const { p } = await propia(usuarioId, vacanteId, postulacionId);
      await repo.agregarNota(p.postulacionId, texto);
    },

    async borrarNota(
      usuarioId: string,
      vacanteId: string,
      postulacionId: string,
      notaId: string,
    ): Promise<void> {
      await propia(usuarioId, vacanteId, postulacionId);
      const ok = await repo.borrarNota(notaId);
      if (!ok) throw new NoEncontrado();
    },
  };
}

export type ServicioPostulantes = ReturnType<typeof crearServicioPostulantes>;

/** Un punto en el que el postulante coincide (o no) con la vacante, para leerse de un vistazo. */
export type Coincide = { nombre: string; si: boolean; detalle?: string };

const mil = (n: number) => `$${n.toLocaleString("en-US")}`;

/**
 * RF-41 · En qué coincide el CV con la vacante: sector, zona, turno, sueldo y experiencia.
 * Es una lectura rápida para la empresa; el porcentaje sigue siendo el que guardó la base.
 */
export function coincideEn(
  cv: Pick<CvDePostulante, "sector" | "municipio" | "turnos" | "sueldoMin" | "experiencias">,
  vacante: Pick<
    VacanteDelDetalle,
    "sector" | "municipio" | "turno" | "sueldoMax" | "experienciaMinMeses"
  >,
  hoy = new Date(),
): Coincide[] {
  const lista: Coincide[] = [];
  if (cv.sector) lista.push({ nombre: "Sector", si: cv.sector === vacante.sector });
  if (cv.municipio && vacante.municipio) {
    const si = cv.municipio === vacante.municipio;
    lista.push({ nombre: "Zona", si, detalle: si ? undefined : `vive en ${cv.municipio}` });
  }
  if (vacante.turno) lista.push({ nombre: "Turno", si: cv.turnos.includes(vacante.turno) });
  if (vacante.experienciaMinMeses > 0) {
    const meses = cv.experiencias.reduce((s, e) => s + mesesEntre(e.inicio, e.fin, hoy), 0);
    lista.push({ nombre: "Experiencia", si: meses >= vacante.experienciaMinMeses });
  }
  if (cv.sueldoMin !== null && vacante.sueldoMax !== null) {
    const diferencia = cv.sueldoMin - vacante.sueldoMax;
    lista.push(
      diferencia > 0
        ? { nombre: "Sueldo", si: false, detalle: `pide ${mil(diferencia)} más` }
        : { nombre: "Sueldo", si: true },
    );
  }
  return lista;
}
