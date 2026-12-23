// Dominio empresa (Parte B). Lo que las rutas y otros dominios pueden usar.
import type { Sesion } from "../../nucleo";
import { crearRepositorioDocumentos } from "./repositorios/documentos";
import { crearRepositorioEmpresa } from "./repositorios/empresa";
import { crearRepositorioEquipo } from "./repositorios/equipo";
import { geocodificarConNominatim } from "./repositorios/geocodificador";
import { leerTextoDePdf } from "./repositorios/lector-pdf";
import { crearRepositorioLogos } from "./repositorios/logos";
import { crearRepositorioPostulantes } from "./repositorios/postulantes";
import { crearRepositorioVacantes } from "./repositorios/vacantes";
import { crearRepositorioVerificacion } from "./repositorios/verificacion";
import { crearServicioEmpresa } from "./servicios/empresa";
import { crearServicioEquipo } from "./servicios/equipo";
import { crearServicioPostulantes } from "./servicios/postulantes";
import { crearServicioVacantesPublicadas } from "./servicios/publicadas";
import { crearServicioVacantes } from "./servicios/vacantes";
import { crearServicioVerificacion } from "./servicios/verificacion";

export { reglasEmpresa } from "./permisos";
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
  ContactoDePostulante,
  CvDePostulante,
  Empresa,
  EstadoPostulacion,
  MiEmpresa,
  PasoDelProceso,
  Postulante,
  Sucursal,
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

/** El logo de la empresa de una vacante (o null). Lo pide la ruta después de `autorizar`. */
export function logoDeVacante(sesion: Sesion, env: object, vacanteId: string) {
  return crearRepositorioLogos(sesion, env).deVacante(vacanteId);
}
