import type { DatosPausa, DatosReporte, DatosResolverReporte } from "@inarimex/esquemas";
import { EntradaInvalida, NoEncontrado } from "../../../nucleo";
import type { RepositorioReportes, TipoReporte } from "../repositorios/reportes";
import { ResolucionRechazada } from "../repositorios/verificacion";

export const MENSAJES_REPORTES = {
  motivo: "Elige qué pasó",
  futura: "Revisa la fecha: todavía no llega",
  tope: "Ya mandaste varios reportes hoy. Los estamos revisando; intenta otra vez mañana.",
  resuelto: "Alguien ya lo resolvió. Revisa cómo quedó.",
  corregido: "Alguien ya cambió el resultado. Revisa cómo quedó.",
  respuesta: "Alguien ya la marcó como leída.",
  seguridad: "Alguien ya lo cambió. Revisa cómo está antes de decidir.",
} as const;

/** Convierte la regla que falló en la base en lo que lee la persona. */
async function conMensajes<T>(
  hacer: () => Promise<T>,
  mensajes: Record<string, () => Error>,
): Promise<T> {
  try {
    return await hacer();
  } catch (error) {
    const propio = error instanceof ResolucionRechazada ? mensajes[error.pista] : undefined;
    throw propio ? propio() : error;
  }
}

/** Reportar una vacante o a un candidato, y resolverlo en el panel (RF-82, RF-100). */
export function crearServicioReportes(repo: RepositorioReportes) {
  return {
    async opciones(tipo: TipoReporte, id: string) {
      const opciones = await repo.opciones(tipo, id);
      if (!opciones) throw new NoEncontrado();
      return opciones;
    },

    async reportar(tipo: TipoReporte, id: string, datos: DatosReporte): Promise<void> {
      try {
        await conMensajes(() => repo.reportar(tipo, id, datos), {
          no_reportable: () => new NoEncontrado(),
          motivo_invalido: () => new EntradaInvalida({ motivo: MENSAJES_REPORTES.motivo }),
          fecha_futura: () => new EntradaInvalida({ ocurrio: MENSAJES_REPORTES.futura }),
          demasiados_reportes: () => new EntradaInvalida({ formulario: MENSAJES_REPORTES.tope }),
        });
      } catch (error) {
        // Tocó dos veces el botón: el primero sí llegó.
        if (error instanceof ResolucionRechazada && error.pista === "ya_reportado") return;
        throw error;
      }
    },

    /** Reportes sin cerrar y respuestas de empresas sin leer. */
    async cola() {
      const [reportes, respuestas] = await Promise.all([repo.cola(), repo.respuestas()]);
      return [...reportes, ...respuestas];
    },
    deEmpresa: (id: string) => repo.deEmpresa(id),
    deCandidato: (id: string) => repo.deCandidato(id),

    async ver(id: string) {
      const reporte = await repo.ver(id);
      if (!reporte) throw new NoEncontrado();
      return reporte;
    },

    async resolver(id: string, datos: DatosResolverReporte): Promise<void> {
      const procede = datos.resultado === "procede";
      await conMensajes(() => repo.resolver(id, procede, datos.nota, datos.mensaje), {
        transicion_invalida: () => new EntradaInvalida({ formulario: MENSAJES_REPORTES.resuelto }),
      });
    },

    /** Cambia el resultado de uno ya cerrado. La primera decisión se conserva. */
    async corregir(id: string, datos: DatosResolverReporte): Promise<void> {
      const procede = datos.resultado === "procede";
      await conMensajes(() => repo.corregir(id, procede, datos.nota, datos.mensaje), {
        transicion_invalida: () => new EntradaInvalida({ formulario: MENSAJES_REPORTES.corregido }),
      });
    },

    /** Marca como leída hasta esa respuesta. Una que llegó después sigue pendiente. */
    async revisarRespuesta(id: string, respuestaId: string): Promise<void> {
      await conMensajes(() => repo.revisarRespuesta(id, respuestaId), {
        transicion_invalida: () => new EntradaInvalida({ formulario: MENSAJES_REPORTES.respuesta }),
      });
    },

    /** Pausa o reactiva la vacante o la sucursal del reporte. Cuál es sale del reporte, no del navegador. */
    async pausar(id: string, datos: DatosPausa): Promise<void> {
      const reporte = await this.ver(id);
      const parte = datos.que === "vacante" ? reporte.vacante : reporte.sucursal;
      if (reporte.tipo !== "vacante" || !parte) throw new NoEncontrado();
      await conMensajes(
        () => repo.cambiarSeguridad(datos.que, parte.id, datos.estado, datos.nota),
        {
          transicion_invalida: () =>
            new EntradaInvalida({ formulario: MENSAJES_REPORTES.seguridad }),
        },
      );
    },
  };
}
