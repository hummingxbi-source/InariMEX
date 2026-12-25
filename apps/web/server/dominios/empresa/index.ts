// Dominio empresa (Parte B). Lo que las rutas y otros dominios pueden usar.
import { NoEncontrado, type Sesion } from "../../nucleo";
import { crearRepositorioCvAbiertos } from "./repositorios/cv-abiertos";
import { crearRepositorioDocumentos } from "./repositorios/documentos";
import { crearRepositorioEmpresa } from "./repositorios/empresa";
import { crearRepositorioEntrevistas } from "./repositorios/entrevistas";
import { crearRepositorioEquipo } from "./repositorios/equipo";
import { crearRepositorioEstadisticas } from "./repositorios/estadisticas";
import { crearRepositorioFacturas } from "./repositorios/facturas";
import { geocodificarConNominatim } from "./repositorios/geocodificador";
import { crearRepositorioHeadhunting } from "./repositorios/headhunting";
import { leerTextoDePdf } from "./repositorios/lector-pdf";
import { crearRepositorioLogos } from "./repositorios/logos";
import { crearRepositorioMensajes } from "./repositorios/mensajes";
import { crearRepositorioPlanes } from "./repositorios/planes";
import { crearRepositorioPostulantes } from "./repositorios/postulantes";
import { crearRepositorioReportes } from "./repositorios/reportes";
import { crearRepositorioTalento } from "./repositorios/talento";
import { crearRepositorioVacantes } from "./repositorios/vacantes";
import { crearRepositorioVerificacion } from "./repositorios/verificacion";
import { crearServicioCvAbiertos } from "./servicios/cv-abiertos";
import { crearServicioEmpresa } from "./servicios/empresa";
import { crearServicioEntrevistas } from "./servicios/entrevistas";
import { crearServicioEquipo } from "./servicios/equipo";
import { crearServicioEstadisticas } from "./servicios/estadisticas";
import { crearServicioFacturas } from "./servicios/facturas";
import { crearServicioHeadhunting } from "./servicios/headhunting";
import { crearServicioMensajes } from "./servicios/mensajes";
import { crearServicioPlanes } from "./servicios/planes";
import { crearServicioPostulantes } from "./servicios/postulantes";
import { crearServicioVacantesPublicadas } from "./servicios/publicadas";
import { crearServicioReportes } from "./servicios/reportes";
import { crearServicioTalento } from "./servicios/talento";
import { crearServicioVacantes } from "./servicios/vacantes";
import { crearServicioVerificacion } from "./servicios/verificacion";

export { reglasEmpresa } from "./permisos";
export type { ServicioCvAbiertos } from "./servicios/cv-abiertos";
export type { ServicioEntrevistas } from "./servicios/entrevistas";
export {
  describirTasaDeRespuesta,
  describirTiempoRespuesta,
  type ServicioEstadisticas,
} from "./servicios/estadisticas";
export { type ServicioFacturas, totalConIva } from "./servicios/facturas";
export type { ServicioHeadhunting } from "./servicios/headhunting";
export type { ServicioMensajes } from "./servicios/mensajes";
export type { ServicioPlanes } from "./servicios/planes";
export {
  type Bandeja,
  type Coincide,
  coincideEn,
  type DetallePostulante,
  PESTANAS,
  type Pestana,
  pestanaDe,
  type ServicioPostulantes,
  type Siguientes,
  siguientes,
} from "./servicios/postulantes";
export {
  aVacanteParaCandidato,
  type VacanteParaCandidato,
} from "./servicios/publicadas";
export { NIVEL_REPORTE, type ServicioReportes } from "./servicios/reportes";
export type { ServicioTalento } from "./servicios/talento";
export {
  diasRestantes,
  estadoVisible,
  PASOS_VACANTE,
  type PasoVacante,
  pasosCompletos,
  type Semaforo,
  type ServicioVacantes,
  semaforo,
} from "./servicios/vacantes";
export {
  type DocumentoDeVerificacion,
  type Expediente,
  type Pendiente,
  type ServicioVerificacion,
  TAMANO_MAXIMO_DOCUMENTO,
} from "./servicios/verificacion";
export type {
  ComparativoSucursal,
  ContactoDePostulante,
  CvAbierto,
  CvDePostulante,
  DatosFactura,
  Empresa,
  Entrevista,
  EstadisticasVacante,
  EstadoDelPlan,
  EstadoEntrevista,
  EstadoPostulacion,
  EstadoSolicitudHeadhunting,
  MensajeHilo,
  MiEmpresa,
  ModalidadEntrevista,
  NotaInterna,
  PasoDelProceso,
  PerfilTerna,
  PlanDelCatalogo,
  Postulante,
  ReportePausa,
  RespuestaDescarte,
  ResumenTalento,
  SolicitudFactura,
  Sucursal,
  TasaDeRespuesta,
  Vacante,
} from "./tipos";
export { SinEmpresa } from "./tipos";

/** Perfil de la empresa con el cliente del usuario (RLS aplica). */
export function servicioDeEmpresa(sesion: Sesion, env: object) {
  return crearServicioEmpresa({ repo: crearRepositorioEmpresa(sesion, env) });
}

/** Datos fiscales, documentos y sucursales de la empresa (RF-95), con el cliente del usuario. */
export function servicioDeVerificacion(sesion: Sesion, env: object) {
  return crearServicioVerificacion({
    empresas: crearRepositorioEmpresa(sesion, env),
    repo: crearRepositorioVerificacion(sesion, env),
    documentos: crearRepositorioDocumentos(sesion, env),
    leerPdf: leerTextoDePdf,
    geocodificar: geocodificarConNominatim,
  });
}

/** Equipo, invitaciones y solicitudes de acceso (RF-104), con el cliente del usuario. */
export function servicioDeEquipo(sesion: Sesion, env: object) {
  return crearServicioEquipo({
    empresas: crearRepositorioEmpresa(sesion, env),
    sucursales: crearRepositorioVerificacion(sesion, env),
    repo: crearRepositorioEquipo(sesion, env),
    documentos: crearRepositorioDocumentos(sesion, env),
  });
}

/** Vacantes de la empresa con el cliente del usuario (RLS aplica). */
export function servicioDeVacantes(sesion: Sesion, env: object) {
  return crearServicioVacantes({
    repo: crearRepositorioVacantes(sesion, env),
    empresas: crearRepositorioEmpresa(sesion, env),
  });
}

/**
 * Vacantes publicadas para el candidato (A, "Vacantes para ti"). Usa el token del candidato:
 * RLS solo deja ver las publicadas y vigentes. Antes, la ruta llama a
 * `autorizar(sesion, reglasEmpresa.verVacantesPublicadas)`.
 */
export function servicioDeVacantesPublicadas(sesion: Sesion, env: object) {
  return crearServicioVacantesPublicadas({ repo: crearRepositorioVacantes(sesion, env) });
}

/**
 * Postulantes de las vacantes de la empresa (RF-40 a RF-42) con su token: RLS solo deja ver las
 * postulaciones a sus vacantes y el CV de quien se postuló (D-026, D-028).
 */
export function servicioDePostulantes(sesion: Sesion, env: object) {
  const vacantes = servicioDeVacantes(sesion, env);
  return crearServicioPostulantes({
    repo: crearRepositorioPostulantes(sesion, env),
    vacantePropia: (usuarioId, vacanteId) => vacantes.obtener(usuarioId, vacanteId),
  });
}

/** La postulación es de esa vacante (si no, NoEncontrado). Comparte el chequeo entre servicios. */
function revisarPostulacionDeVacante(sesion: Sesion, env: object) {
  const repo = crearRepositorioPostulantes(sesion, env);
  return async (postulacionId: string, vacanteId: string) => {
    const p = await repo.obtener(postulacionId);
    if (!p || p.vacanteId !== vacanteId) throw new NoEncontrado();
  };
}

/** Entrevistas de las postulaciones de la empresa (RF-43), con su token. */
export function servicioDeEntrevistas(sesion: Sesion, env: object) {
  const vacantes = servicioDeVacantes(sesion, env);
  return crearServicioEntrevistas({
    repo: crearRepositorioEntrevistas(sesion, env),
    vacantePropia: (usuarioId, vacanteId) => vacantes.obtener(usuarioId, vacanteId),
    postulacionDeVacante: revisarPostulacionDeVacante(sesion, env),
  });
}

/** Hilo de mensajes de las postulaciones de la empresa (RF-115), con su token. */
export function servicioDeMensajes(sesion: Sesion, env: object) {
  const vacantes = servicioDeVacantes(sesion, env);
  return crearServicioMensajes({
    repo: crearRepositorioMensajes(sesion, env),
    vacantePropia: (usuarioId, vacanteId) => vacantes.obtener(usuarioId, vacanteId),
    postulacionDeVacante: revisarPostulacionDeVacante(sesion, env),
  });
}

/** Base de talentos (RF-45, RF-116), con el token de la empresa. */
export function servicioDeTalento(sesion: Sesion, env: object) {
  return crearServicioTalento({ repo: crearRepositorioTalento(sesion, env) });
}

/** Estadísticas por vacante y comparativo de sucursales (EMPRESA-CIERRE 4.5), con su token. */
export function servicioDeEstadisticas(sesion: Sesion, env: object) {
  return crearServicioEstadisticas({ repo: crearRepositorioEstadisticas(sesion, env) });
}

/** Registro de quién abrió qué CV (EMPRESA-CIERRE 4.4, regla 11), solo para el dueño. */
export function servicioDeCvAbiertos(sesion: Sesion, env: object) {
  return crearServicioCvAbiertos({ repo: crearRepositorioCvAbiertos(sesion, env) });
}

/** Facturas del lado de la empresa (EMPRESA-CIERRE 5.3), solo para el dueño. */
export function servicioDeFacturas(sesion: Sesion, env: object) {
  return crearServicioFacturas({ repo: crearRepositorioFacturas(sesion, env) });
}

/** Reportes que pausaron a la empresa y su respuesta (EMPRESA-CIERRE 3.3), con su token. */
export function servicioDeReportes(sesion: Sesion, env: object) {
  return crearServicioReportes({ repo: crearRepositorioReportes(sesion, env) });
}

/** Planes y prueba gratis (RF-50, RF-51), con el token de la empresa. */
export function servicioDePlanes(sesion: Sesion, env: object) {
  return crearServicioPlanes({ repo: crearRepositorioPlanes(sesion, env) });
}

/** Headhunting (RF-70, RF-72), con el token de la empresa. */
export function servicioDeHeadhunting(sesion: Sesion, env: object) {
  return crearServicioHeadhunting({ repo: crearRepositorioHeadhunting(sesion, env) });
}

/** El logo de la empresa de una vacante (o null). Lo pide la ruta después de `autorizar`. */
export function logoDeVacante(sesion: Sesion, env: object, vacanteId: string) {
  return crearRepositorioLogos(sesion, env).deVacante(vacanteId);
}
