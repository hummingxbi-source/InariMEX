// Dominio empresa (Parte B). Lo que las rutas y otros dominios pueden usar.
import type { Sesion } from "../../nucleo";
import { crearRepositorioEmpresa } from "./repositorios/empresa";
import { crearRepositorioVacantes } from "./repositorios/vacantes";
import { crearServicioEmpresa } from "./servicios/empresa";
import { crearServicioVacantesPublicadas } from "./servicios/publicadas";
import { crearServicioVacantes } from "./servicios/vacantes";

export { reglasEmpresa } from "./permisos";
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
export type { Empresa, MiEmpresa, Vacante } from "./tipos";
export { SinEmpresa } from "./tipos";

/** Perfil de la empresa con el cliente del usuario (RLS aplica). */
export function servicioDeEmpresa(sesion: Sesion, env: object) {
  return crearServicioEmpresa({ repo: crearRepositorioEmpresa(sesion, env) });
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
