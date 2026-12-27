import type {
  CamposSectorCv,
  DatosCertificacion,
  DatosCvDatos,
  DatosCvPuesto,
  DatosExperiencia,
  DatosFormacion,
  Diseno,
} from "@inarimex/esquemas";
import { EntradaInvalida, NoAutenticado, NoEncontrado } from "../../../nucleo";
import type { RenglonSinId, RepositorioCv } from "../repositorios/cv";
import { type Cv, SinPerfilDeCandidato, type TipoRenglon } from "../tipos";

/**
 * Reglas del CV del candidato (RF-10, RN-14). Recibe el id del candidato ya autorizado (sale de la
 * sesión, nunca del navegador) y datos ya validados con Zod. No lee cookies ni encabezados.
 */
export type DependenciasCv = { repo: RepositorioCv };

export const LIMITE_RENGLONES = 15;

export const PASOS_CV = ["datos", "experiencia", "formacion", "puesto", "diseno"] as const;
export type PasoCv = (typeof PASOS_CV)[number];

/** Pasos obligatorios para postularse en un clic (RN-14). El diseño siempre tiene valor. */
const PASOS_OBLIGATORIOS = ["datos", "experiencia", "formacion", "puesto"] as const;

export type ProgresoCv = {
  pasos: Record<PasoCv, boolean>;
  /** 0 a 100, por pasos obligatorios completos. */
  porcentaje: number;
  completo: boolean;
  /** Primer paso obligatorio sin terminar, o "diseno" si ya está todo. */
  siguiente: PasoCv;
};

/** Qué tan completo está el CV. Función pura: la usan el inicio, el asistente y la postulación. */
export function calcularProgreso(cv: Cv): ProgresoCv {
  const pasos: Record<PasoCv, boolean> = {
    datos: Boolean(cv.nombre && cv.celular && cv.municipio && cv.sector && cv.puestoDeseado),
    experiencia: cv.sinExperiencia || cv.experiencias.length > 0,
    formacion: cv.formaciones.length > 0,
    puesto: cv.turnos.length > 0 && cv.disponibilidad !== null && cv.trasladoMin !== null,
    diseno: true,
  };
  const hechos = PASOS_OBLIGATORIOS.filter((p) => pasos[p]).length;
  const pendiente = PASOS_OBLIGATORIOS.find((p) => !pasos[p]);
  return {
    pasos,
    porcentaje: Math.round((hechos / PASOS_OBLIGATORIOS.length) * 100),
    completo: pendiente === undefined,
    siguiente: pendiente ?? "diseno",
  };
}

const MENSAJE_LIMITE = `Puedes agregar hasta ${LIMITE_RENGLONES}. Borra uno para agregar otro.`;

export function crearServicioCv({ repo }: DependenciasCv) {
  async function agregarRenglon(candidatoId: string, tipo: TipoRenglon, datos: RenglonSinId) {
    await repo.crear(candidatoId);
    if ((await repo.contar(tipo, candidatoId)) >= LIMITE_RENGLONES) {
      throw new EntradaInvalida({ formulario: MENSAJE_LIMITE });
    }
    await repo.agregar(tipo, candidatoId, datos);
  }

  return {
    /** El CV del candidato; la primera vez crea su renglón vacío. */
    async obtener(candidatoId: string): Promise<Cv> {
      const cv = await repo.obtener(candidatoId);
      if (cv) return cv;
      try {
        await repo.crear(candidatoId);
      } catch (error) {
        // La sesión es de una cuenta que la base ya no reconoce como candidato: hay que volver a entrar.
        if (error instanceof SinPerfilDeCandidato) throw new NoAutenticado();
        throw error;
      }
      const nuevo = await repo.obtener(candidatoId);
      if (!nuevo) throw new NoEncontrado();
      return nuevo;
    },

    async guardarDatos(candidatoId: string, datos: DatosCvDatos) {
      await repo.crear(candidatoId);
      await repo.actualizarNombre(candidatoId, datos.nombre);
      await repo.actualizar(candidatoId, {
        celular: datos.celular,
        municipio: datos.municipio,
        codigoPostal: datos.codigoPostal,
        colonia: datos.colonia,
        sector: datos.sector,
        puestoDeseado: datos.puestoDeseado,
      });
    },

    async agregarExperiencia(candidatoId: string, datos: DatosExperiencia) {
      await agregarRenglon(candidatoId, "experiencias", datos);
      // Si agrega una experiencia, ya no aplica "Aún no tengo experiencia".
      await repo.actualizar(candidatoId, { sinExperiencia: false });
    },

    /** Solo se puede marcar "sin experiencia" si no hay experiencias guardadas. */
    async marcarSinExperiencia(candidatoId: string, sinExperiencia: boolean) {
      if (sinExperiencia && (await repo.contar("experiencias", candidatoId)) > 0) {
        throw new EntradaInvalida({
          formulario: "Ya tienes experiencias guardadas. Bórralas si quieres marcar esta opción.",
        });
      }
      await repo.crear(candidatoId);
      await repo.actualizar(candidatoId, { sinExperiencia });
    },

    agregarFormacion: (candidatoId: string, datos: DatosFormacion) =>
      agregarRenglon(candidatoId, "formaciones", datos),

    agregarCertificacion: (candidatoId: string, datos: DatosCertificacion) =>
      agregarRenglon(candidatoId, "certificaciones", datos),

    /** Borra un renglón propio. Si no existe o es de otra persona, responde igual: no encontrado. */
    async borrarRenglon(candidatoId: string, tipo: TipoRenglon, id: string) {
      if ((await repo.borrar(tipo, candidatoId, id)) === 0) throw new NoEncontrado();
    },

    async guardarPuesto(
      candidatoId: string,
      datos: DatosCvPuesto,
      camposSector: CamposSectorCv | null = null,
    ) {
      await repo.crear(candidatoId);
      await repo.actualizar(candidatoId, camposSector ? { ...datos, camposSector } : datos);
    },

    async guardarDiseno(candidatoId: string, diseno: Diseno) {
      await repo.actualizar(candidatoId, { diseno });
    },

    async cambiarVisibilidad(candidatoId: string, visible: boolean) {
      await repo.actualizar(candidatoId, { visible });
    },
  };
}

export type ServicioCv = ReturnType<typeof crearServicioCv>;
