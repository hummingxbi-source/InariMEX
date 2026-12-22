// Dominio de plataforma (Parte C). Lo que otras partes y las rutas pueden usar.
import {
  crearLimite,
  type Limitador,
  leerEntorno,
  type Sesion,
  verificarTurnstile,
} from "../../nucleo";
import { crearCorreo } from "../../nucleo/correo";
import { crearRepositorioAuth } from "./repositorios/auth";
import { crearRepositorioCorreos } from "./repositorios/correo-outbox";
import { crearRepositorioSegundoFactor } from "./repositorios/segundo-factor";
import { correrTareasDeVacantes } from "./repositorios/tareas-vacantes";
import { crearRepositorioVerificaciones } from "./repositorios/verificacion";
import { crearRepositorioVistaPrevia } from "./repositorios/vista-previa";
import { crearServicioAcceso } from "./servicios/acceso";
import { vaciarCorreos } from "./servicios/correos";
import { crearServicioSegundoFactor } from "./servicios/segundo-factor";
import { crearServicioVerificaciones } from "./servicios/verificacion";

export type { EnCola } from "./repositorios/verificacion";
export type { VacantePublica } from "./repositorios/vista-previa";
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

/** Arma el servicio de acceso con sus piezas reales. */
export function servicioDeAcceso(env: object & { LIMITE_ACCESO?: Limitador }, urlBase: string) {
  const { TURNSTILE_SECRETO } = leerEntorno(env);
  return crearServicioAcceso({
    auth: crearRepositorioAuth(env),
    verificarHumano: (token, ip) => verificarTurnstile(token, TURNSTILE_SECRETO, ip),
    limitar: crearLimite(env.LIMITE_ACCESO, "acceso"),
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
  });
}

/** Cola de verificación de empresas. */
export function servicioDeVerificaciones(sesion: Sesion, env: object) {
  return crearServicioVerificaciones(crearRepositorioVerificaciones(sesion, env));
}

/** Tarea de cada minuto: manda los correos que esperan en la cola. */
export async function tareaCorreos(env: object) {
  const correo = crearCorreo(env);
  if (!correo) {
    console.error("correo_sin_configurar");
    return;
  }
  const resultado = await vaciarCorreos(crearRepositorioCorreos(env), correo);
  if (resultado.enviados + resultado.fallidos > 0) console.info("correos", resultado);
}

/** Tarea diaria: vacantes vencidas, por vencer y sin atender. Las reglas viven en la base. */
export async function tareaVacantes(env: object) {
  console.info("vacantes", await correrTareasDeVacantes(env));
}

/** "Vacantes cerca de ti" sin cuenta (vista previa pública, solo lectura). */
export function servicioDeVistaPrevia(env: object & { LIMITE_ACCESO?: Limitador }) {
  return crearServicioVistaPrevia({
    repo: crearRepositorioVistaPrevia(env),
    limitar: crearLimite(env.LIMITE_ACCESO, "vista-previa"),
  });
}
