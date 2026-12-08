// Dominio de plataforma (Parte C). Lo que otras partes y las rutas pueden usar.
import { crearLimite, type Limitador, leerEntorno, verificarTurnstile } from "../../nucleo";
import { crearRepositorioAuth } from "./repositorios/auth";
import { crearServicioAcceso } from "./servicios/acceso";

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
