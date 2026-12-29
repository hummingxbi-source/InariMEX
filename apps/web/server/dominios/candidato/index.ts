// Dominio candidato (Parte A). Lo que las rutas y otros dominios pueden usar.
import type { Sesion } from "../../nucleo";
import { crearVideos } from "../../nucleo/video";
import { crearRepositorioComprasCv } from "./repositorios/compras-cv";
import { crearRepositorioCv } from "./repositorios/cv";
import { crearRepositorioEmpresaDeVacante } from "./repositorios/empresa-de-vacante";
import { crearRepositorioEncuesta } from "./repositorios/encuesta";
import { crearRepositorioEntrevistasDelCandidato } from "./repositorios/entrevistas";
import { crearRepositorioFoto } from "./repositorios/foto";
import { crearRepositorioGuardadas } from "./repositorios/guardadas";
import { crearRepositorioInvitaciones } from "./repositorios/invitaciones";
import { crearRepositorioMensajesDelCandidato } from "./repositorios/mensajes";
import { crearRepositorioPesos } from "./repositorios/pesos";
import { crearRepositorioPostulaciones } from "./repositorios/postulaciones";
import { crearRepositorioPrivacidad } from "./repositorios/privacidad";
import { crearRepositorioVacanteAbierta } from "./repositorios/vacante-abierta";
import { crearRepositorioVacantePorId } from "./repositorios/vacante-por-id";
import { crearRepositorioVacantesDelCandidato } from "./repositorios/vacantes";
import { crearServicioBusqueda } from "./servicios/busqueda";
import { crearServicioCv } from "./servicios/cv";
import { crearServicioDescargaCv } from "./servicios/descarga-cv";
import { crearServicioEmpresaDeVacante } from "./servicios/empresa-de-vacante";
import { crearServicioEntrevistasDelCandidato } from "./servicios/entrevistas";
import { crearServicioFoto } from "./servicios/foto";
import { crearServicioInvitaciones } from "./servicios/invitaciones";
import { crearServicioMensajesDelCandidato } from "./servicios/mensajes";
import { crearGeneradorPdf, crearPagos, esLocal } from "./servicios/pago-y-pdf";
import { crearServicioPostulaciones } from "./servicios/postulaciones";
import { crearServicioPrivacidad } from "./servicios/privacidad";

export { reglasCandidato } from "./permisos";
export { busquedaDelToken } from "./repositorios/cv";
export type { EncuestaPendiente } from "./repositorios/encuesta";
export type { EmpresaParaOcultar, PreguntaDeBusqueda } from "./repositorios/privacidad";
export { atajosDeBusqueda, type ListaDeVacantes, leerCursor } from "./servicios/busqueda";
export {
  type ClaveRazon,
  type Coincidencia,
  calcularCoincidencia,
  type Razon,
  type VacanteComparable,
} from "./servicios/coincidencia";
export {
  calcularProgreso,
  LIMITE_RENGLONES,
  PASOS_CV,
  type PasoCv,
  type ProgresoCv,
  type ServicioCv,
} from "./servicios/cv";
export {
  type EstadoDeDescarga,
  type MomentoDeCompra,
  momentoDeCompra,
  rutaDeCompra,
} from "./servicios/descarga-cv";
export type { EmpresaDeVacante, PerfilDeEmpresa } from "./servicios/empresa-de-vacante";
export {
  type EntrevistaDelCandidato,
  esquemaRespuestaEntrevista,
  type MomentoDeEntrevista,
} from "./servicios/entrevistas";
export { TAMANO_MAXIMO_FOTO } from "./servicios/foto";
export type { Invitacion } from "./servicios/invitaciones";
export type { MensajeDeEmpresa, PostulacionConMensaje } from "./servicios/mensajes";
export { aDatosPlantilla } from "./servicios/plantilla";
export {
  esFinal,
  type PostulacionConHistorial,
  pasoDelProceso,
  type ResultadoPostular,
  type ServicioPostulaciones,
  sePuedeRetirar,
} from "./servicios/postulaciones";
export type {
  Certificacion,
  CompraDeCv,
  Cv,
  EstadoPostulacion,
  EventoPostulacion,
  Experiencia,
  Formacion,
  PostulacionResumen,
  PreguntaDeVacante,
  TipoRenglon,
} from "./tipos";

/** Arma el servicio del CV con el cliente del usuario (RLS aplica). */
export function servicioDeCv(sesion: Sesion, env: object) {
  return crearServicioCv({ repo: crearRepositorioCv(sesion, env) });
}

/** Arma el servicio de la foto con el cliente del usuario (las políticas de Storage aplican). */
export function servicioDeFoto(sesion: Sesion, env: object) {
  return crearServicioFoto({ repo: crearRepositorioFoto(sesion, env) });
}

/** Comprar y descargar el CV en PDF, con el token del candidato (RF-13, D-185, D-186). */
export function servicioDeDescargaCv(sesion: Sesion, env: object) {
  return crearServicioDescargaCv({
    repo: crearRepositorioComprasCv(sesion, env),
    foto: crearRepositorioFoto(sesion, env),
    pagos: crearPagos(env),
    pdf: crearGeneradorPdf(env),
    hayPagosDePrueba: esLocal(env),
  });
}

/** Postulaciones del candidato con su token: las funciones de C y RLS aplican (D-026, D-027). */
export function servicioDePostulaciones(sesion: Sesion, env: object) {
  return crearServicioPostulaciones({
    repo: crearRepositorioPostulaciones(sesion, env),
    // Subirlo, verlo y borrarlo es de C (D-129): aquí solo importa si este ambiente recibe videos.
    hayVideo: crearVideos(env) !== null,
  });
}

/** Entrevistas del candidato con su token: verlas y contestar (RF-43, D-182). */
export function servicioDeEntrevistasDelCandidato(sesion: Sesion, env: object) {
  return crearServicioEntrevistasDelCandidato({
    repo: crearRepositorioEntrevistasDelCandidato(sesion, env),
  });
}

/** La encuesta después de la entrevista con su token; la base decide cuándo toca (RF-101, D-193). */
export function encuestaDe(sesion: Sesion, env: object) {
  return crearRepositorioEncuesta(sesion, env);
}

/** Mensajes del candidato con las empresas, con su token (RF-115, D-183). */
export function servicioDeMensajesDelCandidato(sesion: Sesion, env: object) {
  return crearServicioMensajesDelCandidato({
    repo: crearRepositorioMensajesDelCandidato(sesion, env),
    postulaciones: crearRepositorioPostulaciones(sesion, env),
  });
}

/** Invitaciones a postularse del candidato con su token: RLS aplica (RF-116, D-139). */
export function servicioDeInvitaciones(sesion: Sesion, env: object) {
  return crearServicioInvitaciones({ repo: crearRepositorioInvitaciones(sesion, env) });
}

/** Quién ve su CV: empresas ocultas, cuántas lo abrieron y si sigue buscando (D-190). */
export function servicioDePrivacidad(sesion: Sesion, env: object) {
  return crearServicioPrivacidad({ repo: crearRepositorioPrivacidad(sesion, env) });
}

/** Los pesos de la coincidencia que valen hoy (D-108), con el token del candidato. */
export function pesosDeCoincidencia(sesion: Sesion, env: object) {
  return crearRepositorioPesos(sesion, env).leer();
}

/** La empresa de una vacante con el token del candidato: RLS solo deja ver las publicadas (D-135). */
export function servicioDeEmpresaDeVacante(sesion: Sesion, env: object) {
  return crearServicioEmpresaDeVacante({ repo: crearRepositorioEmpresaDeVacante(sesion, env) });
}

/** Al abrir una vacante: contar la vista y saber si está en pausa, con el token del candidato (D-136). */
export function vacanteAbiertaPor(sesion: Sesion, env: object) {
  return crearRepositorioVacanteAbierta(sesion, env);
}

/** Vacantes para ti, buscar y filtrar, con el token del candidato (RF-30, RF-31, D-181). */
export function servicioDeBusqueda(sesion: Sesion, env: object) {
  return crearServicioBusqueda({ repo: crearRepositorioVacantesDelCandidato(sesion, env) });
}

/** Una vacante publicada por su id, con el token del candidato: RLS aplica (D-180). */
export function vacantePorId(sesion: Sesion, env: object, id: string) {
  return crearRepositorioVacantePorId(sesion, env).leer(id);
}

/** Vacantes guardadas del candidato (RF-37) con su token: RLS aplica (D-030). */
export function guardadasDe(sesion: Sesion, env: object) {
  return crearRepositorioGuardadas(sesion, env);
}
