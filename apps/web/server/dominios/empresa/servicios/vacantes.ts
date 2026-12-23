import type {
  AccionVacante,
  CamposSector,
  DatosVacanteCondiciones,
  DatosVacantePuesto,
  DatosVacanteRequisitos,
  PreguntaDescarte,
} from "@inarimex/esquemas";
import { EntradaInvalida, NoEncontrado } from "../../../nucleo";
import type { RepositorioEmpresa } from "../repositorios/empresa";
import { CambioRechazado, type RepositorioVacantes } from "../repositorios/vacantes";
import { SinEmpresa, type Vacante } from "../tipos";

// Publicar vacante (RF-20) y su ciclo de vida (RF-22). La base repite cada regla
// (privado.reglas_vacante); aquí se revisan antes para dar un mensaje claro.

export const PASOS_VACANTE = ["puesto", "condiciones", "requisitos", "revisar"] as const;
export type PasoVacante = (typeof PASOS_VACANTE)[number];

/** Estados en los que la vacante ya no se edita. */
const CERRADAS: Vacante["estado"][] = ["cerrada", "vencida"];

/** Pasos con lo obligatorio lleno. Requisitos no tiene campos obligatorios. */
export function pasosCompletos(v: Vacante): Record<Exclude<PasoVacante, "revisar">, boolean> {
  return {
    puesto: Boolean(v.titulo && v.descripcion && v.descripcion.trim().length >= 30),
    condiciones: Boolean(
      v.sueldoMin !== null && v.sueldoMax !== null && v.turno && v.contrato && v.municipio,
    ),
    requisitos: true,
  };
}

/** Días que le quedan a una vacante publicada (RF-21). Nulo si no tiene vencimiento. */
export function diasRestantes(v: Pick<Vacante, "venceEn">, ahora: Date): number | null {
  if (!v.venceEn) return null;
  const restante = new Date(v.venceEn).getTime() - ahora.getTime();
  return restante <= 0 ? 0 : Math.ceil(restante / 86_400_000);
}

export type Semaforo = "vigente" | "por_vencer" | "vencida";

/**
 * Semáforo de vigencia (RF-21): más de 5 días, de 1 a 5, o vencida. Solo aplica a vacantes
 * publicadas o pausadas; las demás no tienen vigencia que cuidar.
 */
export function semaforo(v: Pick<Vacante, "estado" | "venceEn">, ahora: Date): Semaforo | null {
  if (v.estado === "vencida") return "vencida";
  if (v.estado !== "publicada" && v.estado !== "pausada") return null;
  const dias = diasRestantes(v, ahora);
  if (dias === null) return null;
  if (dias === 0) return "vencida";
  return dias <= 5 ? "por_vencer" : "vigente";
}

/** El estado que ve la empresa: una publicada cuyo plazo ya pasó se ve como vencida. */
export function estadoVisible(
  v: Pick<Vacante, "estado" | "venceEn">,
  ahora: Date,
): Vacante["estado"] {
  return semaforo(v, ahora) === "vencida" ? "vencida" : v.estado;
}

const DE_ACCION: Record<AccionVacante, { desde: Vacante["estado"][]; a: Vacante["estado"] }> = {
  publicar: { desde: ["borrador"], a: "publicada" },
  pausar: { desde: ["publicada"], a: "pausada" },
  reactivar: { desde: ["pausada"], a: "publicada" },
  cerrar: { desde: ["en_revision", "publicada", "pausada"], a: "cerrada" },
};

/** Qué decirle a la empresa según la regla que falló en la base (EMPRESA-CIERRE 3 y 4.2). */
const MENSAJE_RECHAZO: Record<string, string> = {
  empresa_sin_verificar:
    "Todavía no verificamos tu empresa. Guardamos tu vacante para que la publiques en cuanto quede lista.",
  sucursal_sin_verificar: "Todavía revisamos el domicilio de esta sucursal.",
  sin_plan: "Necesitas un plan activo para publicar.",
  empresa_pausada: "Tu empresa o esta sucursal está en pausa.",
  faltan_prestaciones: "Elige al menos las prestaciones de ley en las condiciones.",
  sueldo_debajo_del_minimo:
    "Por ley, una vacante de tiempo completo no puede ofrecer menos del salario mínimo. Corrige el sueldo.",
  falta_sucursal: "Elige de qué sucursal es la vacante.",
  sin_permiso: "Pide al encargado o al dueño de la cuenta que haga este cambio.",
  ya_hay_postulantes:
    "Esta vacante ya tiene postulantes, así que sus preguntas de descarte ya no se pueden cambiar.",
  no_renovable: "Solo se renueva una vacante publicada, pausada o vencida.",
};

/** Dos listas de preguntas son iguales si tienen el mismo texto y respuesta, en el mismo orden. */
function mismasPreguntas(a: PreguntaDescarte[], b: PreguntaDescarte[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((p, i) => {
    const otra = b[i];
    return (
      otra !== undefined && p.texto === otra.texto && p.respuestaEsperada === otra.respuestaEsperada
    );
  });
}

function explicar(error: unknown, porDefecto: string): never {
  if (!(error instanceof CambioRechazado)) throw error;
  throw new EntradaInvalida({
    formulario: (error.pista && MENSAJE_RECHAZO[error.pista]) || porDefecto,
  });
}

export function crearServicioVacantes(deps: {
  repo: RepositorioVacantes;
  empresas: RepositorioEmpresa;
  nuevoId?: () => string;
  ahora?: () => Date;
}) {
  const { repo, empresas, nuevoId = () => crypto.randomUUID(), ahora = () => new Date() } = deps;

  async function miEmpresaId(usuarioId: string) {
    const empresa = await empresas.obtenerMia(usuarioId);
    if (!empresa) throw new SinEmpresa();
    return empresa.id;
  }

  /** La vacante solo si es de la empresa de quien pide; si no, "no encontrada" (no se revela). */
  async function propia(usuarioId: string, id: string): Promise<Vacante> {
    const [empresaId, vacante] = await Promise.all([miEmpresaId(usuarioId), repo.obtener(id)]);
    if (!vacante || vacante.empresaId !== empresaId) throw new NoEncontrado();
    return vacante;
  }

  async function editable(usuarioId: string, id: string) {
    const vacante = await propia(usuarioId, id);
    if (CERRADAS.includes(vacante.estado)) {
      throw new EntradaInvalida({
        formulario: "Esta vacante ya está cerrada y no se puede editar.",
      });
    }
    return vacante;
  }

  async function guardar(id: string, datos: Parameters<typeof repo.actualizar>[1]) {
    try {
      await repo.actualizar(id, datos);
    } catch (error) {
      explicar(error, "No pudimos guardar los cambios. Revisa los datos.");
    }
  }

  return {
    obtener: propia,

    /** Si editaste algo importante de una publicada, la versión anterior sigue hasta que se apruebe. */
    tieneCambiosPorRevisar: (id: string) => repo.tieneCambiosPorRevisar(id),

    /** Crea el borrador con el paso 1 y devuelve su id. */
    async crear(
      usuarioId: string,
      datos: DatosVacantePuesto,
      sucursalId?: string,
    ): Promise<string> {
      const empresaId = await miEmpresaId(usuarioId);
      const id = nuevoId();
      try {
        await repo.crear(id, empresaId, sucursalId ? { ...datos, sucursalId } : datos);
      } catch (error) {
        explicar(error, "Llegaste al máximo de vacantes abiertas. Cierra alguna para crear otra.");
      }
      return id;
    },

    async guardarPuesto(usuarioId: string, id: string, datos: DatosVacantePuesto) {
      await editable(usuarioId, id);
      await guardar(id, datos);
    },

    async guardarCondiciones(
      usuarioId: string,
      id: string,
      datos: DatosVacanteCondiciones,
      camposSector?: CamposSector,
    ) {
      await editable(usuarioId, id);
      await guardar(id, camposSector ? { ...datos, camposSector } : datos);
    },

    async guardarRequisitos(usuarioId: string, id: string, datos: DatosVacanteRequisitos) {
      await editable(usuarioId, id);
      await guardar(id, datos);
    },

    /** Preguntas de descarte de la vacante (RF-102), en orden, con su respuesta esperada. */
    async preguntasDe(usuarioId: string, id: string): Promise<PreguntaDescarte[]> {
      await propia(usuarioId, id);
      return repo.preguntasDe(id);
    },

    /** Reemplaza las preguntas de descarte solo si cambiaron (con postulantes la base no deja). */
    async guardarPreguntas(usuarioId: string, id: string, preguntas: PreguntaDescarte[]) {
      await editable(usuarioId, id);
      const actuales = await repo.preguntasDe(id);
      if (mismasPreguntas(actuales, preguntas)) return;
      try {
        await repo.reemplazarPreguntas(id, preguntas);
      } catch (error) {
        explicar(error, "No pudimos guardar las preguntas de descarte.");
      }
    },

    /**
     * Publicar, pausar, reactivar o cerrar. Devuelve el estado final: al publicar puede quedar
     * "en_revision" si pide más de 50 plazas. Sin verificación o sin plan no se publica (RN-27).
     */
    async cambiarEstado(
      usuarioId: string,
      id: string,
      accion: AccionVacante,
      cubierta: boolean | null = null,
    ) {
      const vacante = await propia(usuarioId, id);
      const regla = DE_ACCION[accion];
      if (!regla.desde.includes(vacante.estado)) {
        throw new EntradaInvalida({ formulario: "Esta vacante ya no se puede cambiar así." });
      }
      if (accion === "publicar") {
        const pasos = pasosCompletos(vacante);
        const faltan = (["puesto", "condiciones"] as const).filter((p) => !pasos[p]);
        if (faltan.length > 0) {
          throw new EntradaInvalida({
            formulario: `Antes de publicar, completa: ${faltan.map((p) => NOMBRE_PASO[p]).join(" y ")}.`,
          });
        }
      }
      if (accion === "reactivar" && diasRestantes(vacante, ahora()) === 0) {
        throw new EntradaInvalida({ formulario: "Esta vacante ya venció." });
      }
      // Al cerrar se guarda si se cubrió dentro de InariMex (RF-22, dato para métricas).
      const extra =
        accion === "cerrar" && cubierta !== null ? { cubierta_en_inarimex: cubierta } : undefined;
      try {
        return await repo.cambiarEstado(id, regla.a, extra);
      } catch (error) {
        explicar(error, "No pudimos cambiar la vacante. Revisa sus datos.");
      }
    },

    /** Renueva la vigencia 30 días (RF-21). Una publicada, pausada o vencida (D-107). */
    async renovar(usuarioId: string, id: string) {
      const vacante = await propia(usuarioId, id);
      // 'vencida' es un estado real: la tarea diaria de las 7:00 la deja así (D-082).
      if (!["publicada", "pausada", "vencida"].includes(vacante.estado)) {
        throw new EntradaInvalida({
          formulario: "Solo se renueva una vacante publicada, pausada o vencida.",
        });
      }
      try {
        return await repo.renovar(id);
      } catch (error) {
        explicar(error, "No pudimos renovar la vacante.");
      }
    },

    /** Duplica una vacante como borrador nuevo (RF-22), con sus campos y sus preguntas de descarte. */
    async duplicar(usuarioId: string, id: string): Promise<string> {
      const v = await propia(usuarioId, id);
      const empresaId = await miEmpresaId(usuarioId);
      const nuevo = nuevoId();
      const campos = {
        sucursalId: v.sucursalId,
        titulo: v.titulo,
        sector: v.sector,
        area: v.area,
        plazas: v.plazas,
        descripcion: v.descripcion,
        sueldoMin: v.sueldoMin,
        sueldoMax: v.sueldoMax,
        jornada: v.jornada,
        horasSemana: v.horasSemana,
        camposSector: v.camposSector,
        turno: v.turno,
        horario: v.horario,
        contrato: v.contrato,
        prestaciones: v.prestaciones,
        municipio: v.municipio,
        direccion: v.direccion,
        mostrarDireccion: v.mostrarDireccion,
        escolaridadMin: v.escolaridadMin,
        experienciaMinMeses: v.experienciaMinMeses,
        habilidades: v.habilidades,
        pideVideo: v.pideVideo,
        preguntaVideo: v.preguntaVideo,
      };
      try {
        await repo.crear(nuevo, empresaId, campos);
      } catch (error) {
        explicar(error, "No pudimos duplicar la vacante.");
      }
      // Las preguntas se copian aparte; si fallan, el borrador ya quedó creado.
      const preguntas = await repo.preguntasDe(id);
      if (preguntas.length > 0) await repo.reemplazarPreguntas(nuevo, preguntas);
      return nuevo;
    },

    /**
     * Borra una vacante que nunca se publicó (D-101). Lo publicado no se borra: se cierra, porque
     * el dato sirve para métricas (RF-22). La base solo deja borrar borradores de tus sucursales.
     */
    async borrarBorrador(usuarioId: string, id: string) {
      const vacante = await propia(usuarioId, id);
      if (vacante.estado !== "borrador") {
        throw new EntradaInvalida({
          formulario: "Solo se borran los borradores. Esta vacante puedes cerrarla.",
        });
      }
      if (!(await repo.borrarBorrador(id))) {
        throw new EntradaInvalida({ formulario: "No pudimos borrar este borrador." });
      }
    },

    /** Vacantes de la empresa de quien pide, más nuevas primero. */
    async listarMias(usuarioId: string, limite = 50) {
      const empresaId = await miEmpresaId(usuarioId);
      return repo.listarDeEmpresa(empresaId, Math.min(Math.max(limite, 1), 100));
    },
  };
}

const NOMBRE_PASO = { puesto: "el puesto", condiciones: "las condiciones" } as const;

export type ServicioVacantes = ReturnType<typeof crearServicioVacantes>;
