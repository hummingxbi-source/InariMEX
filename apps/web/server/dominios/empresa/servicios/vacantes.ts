import type {
  AccionVacante,
  DatosVacanteCondiciones,
  DatosVacantePuesto,
  DatosVacanteRequisitos,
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

  return {
    obtener: propia,

    /** Crea el borrador con el paso 1 y devuelve su id. */
    async crear(usuarioId: string, datos: DatosVacantePuesto): Promise<string> {
      const empresaId = await miEmpresaId(usuarioId);
      const id = nuevoId();
      try {
        await repo.crear(id, empresaId, datos);
      } catch (error) {
        if (error instanceof CambioRechazado) {
          throw new EntradaInvalida({
            formulario: "Llegaste al máximo de vacantes abiertas. Cierra alguna para crear otra.",
          });
        }
        throw error;
      }
      return id;
    },

    async guardarPuesto(usuarioId: string, id: string, datos: DatosVacantePuesto) {
      await editable(usuarioId, id);
      await repo.actualizar(id, datos);
    },

    async guardarCondiciones(usuarioId: string, id: string, datos: DatosVacanteCondiciones) {
      await editable(usuarioId, id);
      await repo.actualizar(id, datos);
    },

    async guardarRequisitos(usuarioId: string, id: string, datos: DatosVacanteRequisitos) {
      await editable(usuarioId, id);
      await repo.actualizar(id, datos);
    },

    /**
     * Publicar, pausar, reactivar o cerrar. Devuelve el estado final: al publicar puede quedar
     * "en_revision" si es la primera vacante de una empresa sin verificar (RN-20).
     */
    async cambiarEstado(usuarioId: string, id: string, accion: AccionVacante) {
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
      try {
        return await repo.cambiarEstado(id, regla.a);
      } catch (error) {
        if (error instanceof CambioRechazado) {
          throw new EntradaInvalida({
            formulario: "No pudimos cambiar la vacante. Revisa sus datos.",
          });
        }
        throw error;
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
