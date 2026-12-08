// Dominio candidato (Parte A). Lo que las rutas y otros dominios pueden usar.
import type { Sesion } from "../../nucleo";
import { crearRepositorioCv } from "./repositorios/cv";
import { crearServicioCv } from "./servicios/cv";

export { reglasCandidato } from "./permisos";
export {
  calcularProgreso,
  LIMITE_RENGLONES,
  PASOS_CV,
  type PasoCv,
  type ProgresoCv,
  type ServicioCv,
} from "./servicios/cv";
export { aDatosPlantilla } from "./servicios/plantilla";
export type { Certificacion, Cv, Experiencia, Formacion, TipoRenglon } from "./tipos";

/** Arma el servicio del CV con el cliente del usuario (RLS aplica). */
export function servicioDeCv(sesion: Sesion, env: object) {
  return crearServicioCv({ repo: crearRepositorioCv(sesion, env) });
}
