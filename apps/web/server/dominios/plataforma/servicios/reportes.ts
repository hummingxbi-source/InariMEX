import type { DatosPausa, DatosReporte, DatosResolverReporte } from "@inarimex/esquemas";
import { EntradaInvalida, NoEncontrado } from "../../../nucleo";
import type { RepositorioReportes, TipoEvidencia, TipoReporte } from "../repositorios/reportes";
import { ResolucionRechazada } from "../repositorios/verificacion";

export const MENSAJES_REPORTES = {
  motivo: "Elige qué pasó",
  futura: "Revisa la fecha: todavía no llega",
  tope: "Ya mandaste varios reportes hoy. Los estamos revisando; intenta otra vez mañana.",
  resuelto: "Alguien ya lo resolvió. Revisa cómo quedó.",
  corregido: "Alguien ya cambió el resultado. Revisa cómo quedó.",
  respuesta: "Alguien ya la marcó como leída.",
  seguridad: "Alguien ya lo cambió. Revisa cómo está antes de decidir.",
  cuantas: "Puedes mandar hasta 3 fotos",
  peso: "Una de tus fotos pesa más de 10 MB. Elige una más ligera.",
  formato: "Una de tus fotos no la pudimos leer. Mándalas en JPG o PNG.",
} as const;

export const MAXIMO_EVIDENCIAS = 3;
export const TAMANO_MAXIMO_EVIDENCIA = 10 * 1024 * 1024;

/** Por sus primeros bytes, no por lo que diga el navegador. */
function tipoDeEvidencia(bytes: Uint8Array): TipoEvidencia {
  if (bytes.length > TAMANO_MAXIMO_EVIDENCIA) {
    throw new EntradaInvalida({ fotos: MENSAJES_REPORTES.peso });
  }
  const inicio = String.fromCharCode(...bytes.subarray(0, 12));
  if (inicio.startsWith("\xff\xd8\xff")) return "image/jpeg";
  if (inicio.startsWith("\x89PNG\r\n\x1a\n")) return "image/png";
  if (inicio.startsWith("RIFF") && inicio.endsWith("WEBP")) return "image/webp";
  throw new EntradaInvalida({ fotos: MENSAJES_REPORTES.formato });
}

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

    /** Dice si se guardaron todas las fotos. El reporte se queda aunque alguna falle. */
    async reportar(
      tipo: TipoReporte,
      id: string,
      datos: DatosReporte,
      fotos: Uint8Array[] = [],
    ): Promise<{ fotosGuardadas: boolean }> {
      if (fotos.length > MAXIMO_EVIDENCIAS) {
        throw new EntradaInvalida({ fotos: MENSAJES_REPORTES.cuantas });
      }
      const revisadas = fotos.map((bytes) => ({ bytes, tipo: tipoDeEvidencia(bytes) }));
      let reporte: string;
      try {
        reporte = await conMensajes(() => repo.reportar(tipo, id, datos), {
          no_reportable: () => new NoEncontrado(),
          motivo_invalido: () => new EntradaInvalida({ motivo: MENSAJES_REPORTES.motivo }),
          fecha_futura: () => new EntradaInvalida({ ocurrio: MENSAJES_REPORTES.futura }),
          demasiados_reportes: () => new EntradaInvalida({ formulario: MENSAJES_REPORTES.tope }),
        });
      } catch (error) {
        // Tocó dos veces el botón: el primero sí llegó.
        if (error instanceof ResolucionRechazada && error.pista === "ya_reportado") {
          return { fotosGuardadas: true };
        }
        throw error;
      }
      try {
        // Una por una: la base cuenta las que ya hay.
        for (const { bytes, tipo } of revisadas) await repo.guardarEvidencia(reporte, bytes, tipo);
        return { fotosGuardadas: true };
      } catch {
        return { fotosGuardadas: false };
      }
    },

    /** Null si no se pudieron cargar: el reporte se revisa igual. */
    async evidencias(id: string): Promise<string[] | null> {
      try {
        return await repo.evidencias(id);
      } catch {
        return null;
      }
    },

    async evidencia(id: string, archivo: string) {
      const foto = await repo.leerEvidencia(id, archivo);
      if (!foto) throw new NoEncontrado();
      await repo.evidenciaAbierta(id);
      return foto;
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
