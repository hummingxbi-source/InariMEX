import type { DatosAgendarEntrevista } from "@inarimex/esquemas";
import { EntradaInvalida, NoEncontrado } from "../../../nucleo";
import type {
  DatosAgendar,
  RechazoEntrevista,
  RepositorioEntrevistas,
} from "../repositorios/entrevistas";
import type { Entrevista, Vacante } from "../tipos";

/**
 * RF-43 · Agendar y gestionar entrevistas (Parte B) sobre las funciones de la Fase 0. La base valida
 * el domicilio verificado, el enlace de video y las transiciones; aquí se traduce el error a un
 * mensaje claro y se confirma que la postulación es de una vacante de la empresa.
 */
export type DependenciasEntrevistas = {
  repo: RepositorioEntrevistas;
  /** La vacante, solo si es de la empresa (si no, NoEncontrado). */
  vacantePropia: (usuarioId: string, vacanteId: string) => Promise<Vacante>;
  postulacionDeVacante: (postulacionId: string, vacanteId: string) => Promise<void>;
};

const MENSAJE: Record<RechazoEntrevista, string> = {
  sin_permiso: "No encontramos esa entrevista.",
  transicion_invalida: "Pasa a la persona a revisión antes de agendar, o recarga para ver cómo va.",
  solo_lectura: "Tu plan terminó. Puedes ver, pero ya no agendar entrevistas.",
  maximo_de_cambios: "Ya cambiaste el horario dos veces: confirma o cancela esta entrevista.",
  fecha_no_valida: "Elige una fecha dentro de los próximos 90 días.",
  domicilio_no_verificado:
    "La entrevista presencial solo puede ser en una sucursal verificada de tu empresa.",
  enlace_no_valido: "Usa un enlace de Google Meet, Zoom o Teams.",
};

const campoDe: Partial<Record<RechazoEntrevista, string>> = {
  fecha_no_valida: "iniciaEn",
  domicilio_no_verificado: "sucursalId",
  enlace_no_valido: "enlace",
};

function lanzar(motivo: RechazoEntrevista): never {
  if (motivo === "sin_permiso") throw new NoEncontrado();
  const campo = campoDe[motivo] ?? "formulario";
  throw new EntradaInvalida({ [campo]: MENSAJE[motivo] });
}

export function crearServicioEntrevistas({
  repo,
  vacantePropia,
  postulacionDeVacante,
}: DependenciasEntrevistas) {
  return {
    async agendar(
      usuarioId: string,
      vacanteId: string,
      postulacionId: string,
      datos: DatosAgendarEntrevista,
    ): Promise<string> {
      await vacantePropia(usuarioId, vacanteId);
      await postulacionDeVacante(postulacionId, vacanteId);
      const carga: DatosAgendar = {
        modalidad: datos.modalidad,
        iniciaEn: datos.iniciaEn.toISOString(),
        duracionMin: datos.duracionMin,
        sucursalId: datos.sucursalId,
        enlace: datos.enlace,
        quienRecibe: datos.quienRecibe,
        indicaciones: datos.indicaciones,
      };
      const r = await repo.agendar(postulacionId, carga);
      if (!r.ok) lanzar(r.motivo);
      return r.valor;
    },

    async reprogramar(
      usuarioId: string,
      vacanteId: string,
      entrevistaId: string,
      iniciaEn: Date,
    ): Promise<void> {
      await vacantePropia(usuarioId, vacanteId);
      const r = await repo.reprogramar(entrevistaId, iniciaEn.toISOString());
      if (!r.ok) lanzar(r.motivo);
    },

    async terminar(
      usuarioId: string,
      vacanteId: string,
      entrevistaId: string,
      estado: "cancelada" | "realizada" | "no_se_presento",
    ): Promise<void> {
      await vacantePropia(usuarioId, vacanteId);
      const r = await repo.terminar(entrevistaId, estado);
      if (!r.ok) lanzar(r.motivo);
    },

    listar(postulacionId: string): Promise<Entrevista[]> {
      return repo.deLaPostulacion(postulacionId);
    },
  };
}

export type ServicioEntrevistas = ReturnType<typeof crearServicioEntrevistas>;
