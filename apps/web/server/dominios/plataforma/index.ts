// Dominio de plataforma (Parte C). Lo que otras partes y las rutas pueden usar.
import {
  crearLimite,
  type Limitador,
  leerEntorno,
  type Sesion,
  verificarTurnstile,
} from "../../nucleo";
import { crearCorreo, secretoDeRebotes } from "../../nucleo/correo";
import { firmaValida } from "../../nucleo/firma";
import { crearVideos } from "../../nucleo/video";
import { crearRepositorioAjustes } from "./repositorios/ajustes";
import { crearRepositorioAuth } from "./repositorios/auth";
import { crearRepositorioAvisos } from "./repositorios/avisos";
import { avisarAdministradores, avisarFallas, recordarAtrasos } from "./repositorios/avisos-admin";
import { crearRepositorioBitacora } from "./repositorios/bitacora";
import { crearRepositorioCodigos } from "./repositorios/codigos";
import { crearRepositorioCoincidencia } from "./repositorios/coincidencia";
import { crearRepositorioCorreos } from "./repositorios/correo-outbox";
import { crearRepositorioCuenta } from "./repositorios/cuenta";
import { crearRepositorioCuentas } from "./repositorios/cuentas";
import { crearRepositorioDispositivos } from "./repositorios/dispositivos";
import { crearRepositorioExportar } from "./repositorios/exportar";
import { avisarFinDePrueba } from "./repositorios/fin-de-prueba";
import { crearRepositorioHeadhunting } from "./repositorios/headhunting";
import { crearRepositorioLimpieza } from "./repositorios/limpieza";
import { crearRepositorioLista69b } from "./repositorios/lista-69b";
import {
  anotarEnLaBase,
  anotarErrorDelServidor,
  anotarIntentoFallido,
  anotarTarea,
  correosCorriendo,
  type IntentoFallido,
  leerSalud,
} from "./repositorios/medicion";
import { crearRepositorioModeracion } from "./repositorios/moderacion";
import { crearRepositorioPreferencias } from "./repositorios/preferencias";
import { crearRepositorioPreregistros } from "./repositorios/preregistros";
import { crearRepositorioReportes } from "./repositorios/reportes";
import { resumirVacantes } from "./repositorios/resumen-vacantes";
import { crearRepositorioSegundoFactor } from "./repositorios/segundo-factor";
import { crearRepositorioTablero } from "./repositorios/tablero";
import { correrTareasDeVacantes } from "./repositorios/tareas-vacantes";
import { crearRepositorioVerificaciones } from "./repositorios/verificacion";
import { crearRepositorioVideo, crearRepositorioVideosVencidos } from "./repositorios/video";
import { crearRepositorioVistaPrevia } from "./repositorios/vista-previa";
import { crearServicioAcceso } from "./servicios/acceso";
import { crearServicioAjustes } from "./servicios/ajustes";
import { crearServicioAvisos } from "./servicios/avisos";
import { vaciarCorreos } from "./servicios/correos";
import { crearServicioCuenta } from "./servicios/cuenta";
import { crearServicioCuentas } from "./servicios/cuentas";
import { crearServicioDispositivos } from "./servicios/dispositivos";
import { crearServicioEmpleos } from "./servicios/empleos";
import { crearServicioExportar } from "./servicios/exportar";
import { crearServicioHeadhunting } from "./servicios/headhunting";
import { limpiarDatos } from "./servicios/limpieza";
import { actualizarLista69b } from "./servicios/lista-69b";
import { leerMedicion } from "./servicios/medicion";
import { crearServicioModeracion } from "./servicios/moderacion";
import { crearServicioPreferencias } from "./servicios/preferencias";
import { crearServicioPreregistros } from "./servicios/preregistros";
import { anotarRebote } from "./servicios/rebotes";
import { crearServicioReportes } from "./servicios/reportes";
import { resumirATodos } from "./servicios/resumen-vacantes";
import { crearServicioSegundoFactor } from "./servicios/segundo-factor";
import { crearServicioVerificaciones } from "./servicios/verificacion";
import { borrarVideosVencidos, crearServicioVideo } from "./servicios/video";

export { recibirEnSimulador, verEnSimulador } from "../../nucleo/video-simulado";
export type { EnlaceDeVideo } from "../../nucleo/video-tipos";
export type { EnCola } from "./repositorios/verificacion";
export type { VacantePublica } from "./repositorios/vista-previa";
export type { MunicipioConEmpleos, PaginaDeEmpleos } from "./servicios/empleos";
export { mapaDelSitio, reglasParaBuscadores } from "./servicios/empleos";
export type { ExpedienteDeEmpresa } from "./servicios/verificacion";
export type { VistaPrevia } from "./servicios/vista-previa";

import { crearServicioVistaPrevia } from "./servicios/vista-previa";

export { reglasPlataforma } from "./permisos";
export {
  destinoTrasEntrar,
  MENSAJES_ACCESO,
  type ServicioAcceso,
  VERSIONES_LEGALES,
} from "./servicios/acceso";

export {
  MAXIMO_EVIDENCIAS,
  MENSAJES_REPORTES,
  TAMANO_MAXIMO_EVIDENCIA,
} from "./servicios/reportes";

/** Cuenta un intento de entrar que falló (D-173). Si no se puede contar, a la persona no le afecta. */
const contarFallido = (env: object) => (tipo: IntentoFallido) =>
  anotarIntentoFallido(env, tipo).catch((error) => console.error("intento_fallido", error));

/** Arma el servicio de acceso con sus piezas reales. */
export function servicioDeAcceso(env: object & { LIMITE_ACCESO?: Limitador }, urlBase: string) {
  const { TURNSTILE_SECRETO } = leerEntorno(env);
  return crearServicioAcceso({
    auth: crearRepositorioAuth(env),
    verificarHumano: (token, ip) => verificarTurnstile(token, TURNSTILE_SECRETO, ip),
    limitar: crearLimite(env.LIMITE_ACCESO, "acceso"),
    codigos: crearRepositorioCodigos(env),
    contarFallido: contarFallido(env),
    urlBase,
  });
}

/** Segundo factor de quien tiene la sesión. */
export function servicioDeSegundoFactor(
  sesion: Sesion,
  env: object & { LIMITE_ACCESO?: Limitador },
) {
  return crearServicioSegundoFactor({
    repo: crearRepositorioSegundoFactor(sesion, env),
    limitar: crearLimite(env.LIMITE_ACCESO, "segundo-factor"),
    contarFallido: () => contarFallido(env)("segundo_factor"),
  });
}

/** Cola de verificación de empresas. */
export function servicioDeVerificaciones(sesion: Sesion, env: object) {
  return crearServicioVerificaciones(crearRepositorioVerificaciones(sesion, env));
}

/** Cómo va el piloto contra sus metas. Solo cantidades. */
export function repositorioDeTablero(sesion: Sesion, env: object) {
  return crearRepositorioTablero(sesion, env);
}

/** Límites y plazos que se cambian desde el panel (RF-55). */
export function servicioDeAjustes(sesion: Sesion, env: object) {
  return crearServicioAjustes(crearRepositorioAjustes(sesion, env));
}

/** Cuánto cuenta cada cosa en la coincidencia (RF-34). */
export function repositorioDeCoincidencia(sesion: Sesion, env: object) {
  return crearRepositorioCoincidencia(sesion, env);
}

/** Reportar una vacante o a un candidato, y la cola del panel. */
export function servicioDeReportes(sesion: Sesion, env: object) {
  return crearServicioReportes(crearRepositorioReportes(sesion, env));
}

/** Lo que las empresas piden que InariMex busque. */
export function servicioDeHeadhunting(sesion: Sesion, env: object) {
  return crearServicioHeadhunting(crearRepositorioHeadhunting(sesion, env));
}

/** Los pre-registros de la landing: importarlos y reconocerlos. */
export function servicioDePreregistros(sesion: Sesion, env: object) {
  return crearServicioPreregistros(crearRepositorioPreregistros(sesion, env));
}

/** Listas en CSV para el administrador. Cada una queda en la bitácora. */
export function servicioDeExportar(sesion: Sesion, env: object) {
  return crearServicioExportar(crearRepositorioExportar(sesion, env));
}

/** Quién hizo qué y cuándo. Solo se consulta: la base no deja cambiarla. */
export function repositorioDeBitacora(sesion: Sesion, env: object) {
  return crearRepositorioBitacora(sesion, env);
}

/** Buscar, suspender, reactivar y borrar cuentas de otras personas. */
export function servicioDeCuentas(sesion: Sesion, env: object) {
  return crearServicioCuentas(crearRepositorioCuentas(sesion, env));
}

/** Vacantes en revisión y cambios a algo ya aprobado. */
export function servicioDeModeracion(sesion: Sesion, env: object) {
  return crearServicioModeracion(crearRepositorioModeracion(sesion, env));
}

/** Tarea de cada minuto: encola los recordatorios y manda los correos que esperan en la cola. */
export async function tareaCorreos(env: object) {
  const repositorio = crearRepositorioCorreos(env);
  // Aunque no haya correo: el recordatorio también se ve en la app. Y si falla, los demás salen igual.
  try {
    const entrevistas = await repositorio.recordarEntrevistas();
    if (entrevistas > 0) console.info("recordatorios", { entrevistas });
  } catch (error) {
    console.error("recordatorios", error);
  }
  const correo = crearCorreo(env);
  if (!correo) {
    console.error("correo_sin_configurar");
    return;
  }
  const resultado = await vaciarCorreos(repositorio, correo);
  if (resultado.enviados + resultado.fallidos > 0) console.info("correos", resultado);
}

/** Lo que avisa Resend de un correo que ya salió. Falso si la firma no es suya. */
export async function recibirAvisoDeCorreo(
  env: object,
  encabezados: Headers,
  cuerpo: string,
): Promise<boolean> {
  const secreto = secretoDeRebotes(env);
  if (!secreto) console.error("rebotes_sin_configurar");
  if (!secreto || !(await firmaValida(encabezados, cuerpo, secreto))) return false;
  const motivo = await anotarRebote(crearRepositorioCorreos(env), leerJson(cuerpo));
  if (motivo) console.warn("correo_rebotado", { motivo });
  return true;
}

function leerJson(texto: string): unknown {
  try {
    return JSON.parse(texto);
  } catch {
    return null;
  }
}

/** Baja con el enlace del correo, sin entrar: la llave es el permiso. */
export function darDeBaja(env: object, llave: string): Promise<boolean> {
  return crearRepositorioCorreos(env).darDeBaja(llave);
}

/** Qué correos quiere recibir quien tiene la sesión. */
export function servicioDePreferencias(sesion: Sesion, env: object) {
  return crearServicioPreferencias(crearRepositorioPreferencias(sesion, env));
}

/** Centro de avisos de quien tiene la sesión. */
export function servicioDeAvisos(sesion: Sesion, env: object) {
  return crearServicioAvisos(crearRepositorioAvisos(sesion, env));
}

/** La cuenta de quien tiene la sesión: cambiar su contraseña y borrarla. */
export function servicioDeCuenta(sesion: Sesion, env: object & { LIMITE_ACCESO?: Limitador }) {
  return crearServicioCuenta({
    sesion,
    repo: crearRepositorioCuenta(sesion, env),
    auth: crearRepositorioAuth(env),
    limitar: crearLimite(env.LIMITE_ACCESO, "cuenta"),
  });
}

/** Ver y cerrar los dispositivos con la cuenta abierta. */
export function servicioDeDispositivos(
  sesion: Sesion,
  env: object & { LIMITE_ACCESO?: Limitador },
) {
  return crearServicioDispositivos({
    sesion,
    repo: crearRepositorioDispositivos(sesion, env),
    limitar: crearLimite(env.LIMITE_ACCESO, "dispositivos"),
  });
}

/** Los navegadores donde ha entrado quien tiene la sesión. */
export function repositorioDeDispositivos(sesion: Sesion, env: object) {
  return crearRepositorioDispositivos(sesion, env);
}

/** Velocidad y errores que manda el navegador (D-126). Falso si no se entiende. */
export async function anotarMedicion(
  env: object & { LIMITE_MEDICION?: Limitador },
  cuerpo: string,
  ip: string | null,
): Promise<boolean> {
  await crearLimite(env.LIMITE_MEDICION, "medicion")(`ip:${ip ?? "sin-ip"}`);
  const medicion = leerMedicion(cuerpo);
  if (!medicion) return false;
  await anotarEnLaBase(env, medicion);
  return true;
}

/** Guarda un error del servidor para /admin/salud (D-150). El texto ya llega sin datos personales. */
export function anotarFallaDelServidor(env: object) {
  return (donde: string, texto: string) => anotarErrorDelServidor(env, donde, texto);
}

/** Anota que una tarea programada terminó bien (D-174). Si no se puede anotar, la tarea ya hizo lo suyo. */
export const terminoTarea = (env: object, nombre: string) =>
  anotarTarea(env, nombre).catch((error) => console.error("tarea_sin_anotar", error));

/** Para vigilar la app desde fuera: ¿contesta la base y corren las tareas? (D-174) */
export async function revisionCompleta(
  env: object & { LIMITE_MEDICION?: Limitador },
  ip: string | null,
) {
  await crearLimite(env.LIMITE_MEDICION, "salud")(`ip:${ip ?? "sin-ip"}`);
  try {
    const tareas = await correosCorriendo(env);
    return { ok: tareas, base: true, tareas };
  } catch (error) {
    console.error("revision_completa", error);
    return { ok: false, base: false, tareas: null };
  }
}

/** Cómo va la app: velocidad, errores, tareas y correos. Solo administradores. */
export const saludDeLaApp = leerSalud;

/**
 * Cada hora, de 8:00 a 20:00: un correo a los administradores si llegó algo por revisar (NT-46) y otro
 * si algo empezó a fallar (D-151). Primero las fallas: que lo otro no pueda callarlas. Al final, y una
 * vez al día, lo que lleva más de 1 día hábil sin atenderse (D-156).
 */
export async function tareaAdministradores(env: object) {
  console.info("fallas", { nuevas: await avisarFallas(env) });
  console.info("avisos_admin", { nuevas: await avisarAdministradores(env) });
  console.info("atrasos", { recordadas: await recordarAtrasos(env) });
}

/**
 * Tarea diaria: vacantes vencidas, por vencer y sin atender, pruebas gratis por terminar y el
 * resumen de vacantes nuevas a cada candidato. Las reglas viven en la base.
 */
export async function tareaVacantes(env: object) {
  console.info("vacantes", await correrTareasDeVacantes(env));
  console.info("fin_de_prueba", await avisarFinDePrueba(env));
  // Después de vencer las que tocaban, para no anunciar una que ya cerró.
  console.info("resumen_vacantes", await resumirATodos(() => resumirVacantes(env)));
}

/** El video de la postulación: subirlo y verlo. */
export function servicioDeVideo(sesion: Sesion, env: object & { LIMITE_POSTULAR?: Limitador }) {
  return crearServicioVideo({
    sesion,
    repo: crearRepositorioVideo(sesion, env),
    videos: crearVideos(env),
    limitar: crearLimite(env.LIMITE_POSTULAR, "video"),
  });
}

/** Tarea diaria: archivos y empresas que ya no se deben guardar. Las reglas viven en la base. */
export async function tareaLimpieza(env: object) {
  // Primero los videos: una empresa cerrada no se borra mientras tenga alguno.
  try {
    const { videos, completa } = await borrarVideosVencidos(
      crearRepositorioVideosVencidos(env),
      crearVideos(env),
    );
    if (!completa) console.error("limpieza_videos", { videos, completa });
    else console.info("limpieza_videos", { videos });
  } catch (error) {
    console.error("limpieza_videos", error);
  }
  const repo = crearRepositorioLimpieza(env);
  // Aparte: que una no impida la otra.
  try {
    const olvidados = await repo.olvidar();
    if (olvidados.fallidas > 0) console.error("limpieza_vencidos", olvidados);
    else console.info("limpieza_vencidos", olvidados);
  } catch (error) {
    console.error("limpieza_vencidos", error);
  }
  const resultado = await limpiarDatos(repo);
  if (resultado.fallidas > 0 || !resultado.completa) console.error("limpieza", resultado);
  else console.info("limpieza", resultado);
}

/** Tarea semanal: la lista 69-B del SAT. Si falla, queda la anterior y el panel avisa si ya es vieja. */
export async function tareaLista69b(env: object) {
  const registros = await actualizarLista69b(crearRepositorioLista69b(env));
  console.info("lista_69b", registros === null ? "sin cambios" : { registros });
}

/**
 * "Vacantes cerca de ti" sin cuenta (vista previa pública, solo lectura). Usa el límite holgado:
 * con el de acceso (5 por minuto), varias personas en el mismo wifi se bloqueaban por mirar (D-149).
 */
export function servicioDeVistaPrevia(env: object & { LIMITE_MEDICION?: Limitador }) {
  return crearServicioVistaPrevia({
    repo: crearRepositorioVistaPrevia(env),
    limitar: crearLimite(env.LIMITE_MEDICION, "vista-previa"),
  });
}

/** Empleos por sector y municipio, sin cuenta (RF-94). Los mismos datos que la vista previa. */
export function servicioDeEmpleos(env: object & { LIMITE_MEDICION?: Limitador }) {
  return crearServicioEmpleos({
    repo: crearRepositorioVistaPrevia(env),
    limitar: crearLimite(env.LIMITE_MEDICION, "empleos"),
  });
}
