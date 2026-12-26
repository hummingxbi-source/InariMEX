// Dominio candidato (Parte A). Lo que las rutas y otros dominios pueden usar.
import { leerEntorno, type Sesion } from "../../nucleo";
import { crearRepositorioCv } from "./repositorios/cv";
import { crearRepositorioEmpresaDeVacante } from "./repositorios/empresa-de-vacante";
import { crearRepositorioFoto } from "./repositorios/foto";
import { crearRepositorioGuardadas } from "./repositorios/guardadas";
import { crearRepositorioPesos } from "./repositorios/pesos";
import { crearRepositorioPostulaciones } from "./repositorios/postulaciones";
import { crearRepositorioVacanteAbierta } from "./repositorios/vacante-abierta";
import { videoSimulado } from "./repositorios/video-simulado";
import { crearServicioCv } from "./servicios/cv";
import { crearServicioEmpresaDeVacante } from "./servicios/empresa-de-vacante";
import { crearServicioFoto } from "./servicios/foto";
import { crearServicioPostulaciones } from "./servicios/postulaciones";
import type { ServicioDeVideo } from "./servicios/video";

export { reglasCandidato } from "./permisos";
export { busquedaDelToken } from "./repositorios/cv";
export { recibirVideoSimulado } from "./repositorios/video-simulado";
export {
  buscarVacantes,
  hayFiltros,
  type ListaDeVacantes,
  listarVacantes,
  municipiosConVacantes,
  type Resultado,
  sectorDeBusqueda,
  type VacanteBuscable,
} from "./servicios/busqueda";
export {
  type ClaveRazon,
  type Coincidencia,
  calcularCoincidencia,
  ordenarParaTi,
  type Razon,
  separarPorMinimo,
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
export type { EmpresaDeVacante } from "./servicios/empresa-de-vacante";
export { TAMANO_MAXIMO_FOTO } from "./servicios/foto";
export { atajosDeBusqueda, elegirParaInicio } from "./servicios/inicio";
export { aDatosPlantilla } from "./servicios/plantilla";
export {
  esFinal,
  type MensajeDeEmpresa,
  type PostulacionConHistorial,
  type PostulacionConMensaje,
  pasoDelProceso,
  type ResultadoPostular,
  type ServicioPostulaciones,
  sePuedeRetirar,
} from "./servicios/postulaciones";
export type {
  Certificacion,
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

/** Postulaciones del candidato con su token: las funciones de C y RLS aplican (D-026, D-027). */
export function servicioDePostulaciones(sesion: Sesion, env: object) {
  const servicio = servicioDeVideo(env);
  return crearServicioPostulaciones({
    repo: crearRepositorioPostulaciones(sesion, env),
    video: servicio && { servicio, candidatoId: sesion.usuarioId },
  });
}

/**
 * El video de las postulaciones (RF-35, D-140). Apagado fuera de local: cuando exista el servicio de C,
 * aquí se cambia el simulador por el real.
 */
export function servicioDeVideo(env: object): ServicioDeVideo | null {
  return leerEntorno(env).AMBIENTE === "local" ? videoSimulado : null;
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

/** Vacantes guardadas del candidato (RF-37) con su token: RLS aplica (D-030). */
export function guardadasDe(sesion: Sesion, env: object) {
  return crearRepositorioGuardadas(sesion, env);
}
