import type { DatosModeracion } from "@inarimex/esquemas";
import { EntradaInvalida } from "../../../nucleo";
import type {
  CambioEnRevision,
  EnModeracion,
  RepositorioModeracion,
  TipoModeracion,
  VacanteEnRevision,
} from "../repositorios/moderacion";
import { ResolucionRechazada } from "../repositorios/verificacion";

/** Vacantes que esperan publicarse y cambios a algo ya aprobado (RF-82, RF-98). */
export type Revision = { version: string } & (
  | ({ tipo: "vacante" } & Omit<VacanteEnRevision, "actualizadoEn">)
  | ({ tipo: "cambio" } & Omit<CambioEnRevision, "creadoEn">)
);

export const MENSAJES_MODERACION = {
  cambio: "La empresa lo cambió o alguien ya lo resolvió. Revisa otra vez antes de decidir.",
  noPublica:
    "La empresa o su sucursal no puede publicar por ahora: está en pausa, sin verificar o sin plan activo.",
  noSeAplica:
    "Estos cambios no se pueden aplicar juntos. Recházalos y pídele a la empresa que los mande otra vez.",
} as const;

const MENSAJE_POR_PISTA: Record<string, string> = {
  empresa_no_publica: MENSAJES_MODERACION.noPublica,
  no_se_aplica: MENSAJES_MODERACION.noSeAplica,
  sueldo_debajo_del_minimo: MENSAJES_MODERACION.noSeAplica,
};

/** Las preguntas viven en otra tabla: cambiarlas no mueve la fecha de la vacante. */
async function huella(textos: string[]): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(textos));
  const resumen = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(resumen)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function crearServicioModeracion(repo: RepositorioModeracion) {
  return {
    async cola(): Promise<EnModeracion[]> {
      return (await Promise.all([repo.vacantesEnRevision(), repo.cambiosPendientes()])).flat();
    },

    /** Null si ya no espera decisión. */
    async revision(tipo: TipoModeracion, id: string): Promise<Revision | null> {
      if (tipo === "vacante") {
        const leida = await repo.vacante(id);
        if (!leida) return null;
        const { actualizadoEn, ...vacante } = leida;
        return {
          tipo,
          version: `${actualizadoEn}|${await huella(vacante.preguntas)}`,
          ...vacante,
        };
      }
      const leido = await repo.cambio(id);
      if (!leido) return null;
      const { creadoEn, ...cambio } = leido;
      return { tipo, version: creadoEn, ...cambio };
    },

    async resolver(tipo: TipoModeracion, id: string, datos: DatosModeracion): Promise<void> {
      const cambio = new EntradaInvalida({ formulario: MENSAJES_MODERACION.cambio });
      const actual = await this.revision(tipo, id);
      if (!actual || actual.version !== datos.version) throw cambio;
      const aprobar = datos.resultado === "aprobada";
      try {
        if (tipo === "vacante") {
          const [actualizadoEn = ""] = datos.version.split("|");
          await repo.resolverVacante(id, actualizadoEn, aprobar, datos.nota);
        } else {
          await repo.resolverCambio(id, aprobar, datos.nota);
        }
      } catch (error) {
        if (!(error instanceof ResolucionRechazada)) throw error;
        const mensaje = MENSAJE_POR_PISTA[error.pista];
        throw mensaje ? new EntradaInvalida({ formulario: mensaje }) : cambio;
      }
    },
  };
}
