// Dominio candidato (Parte A). Lo que las rutas y otros dominios pueden usar.
import type { Sesion } from "../../nucleo";
import { crearRepositorioCv } from "./repositorios/cv";
import { crearRepositorioFoto } from "./repositorios/foto";
import { crearServicioCv } from "./servicios/cv";
import { crearServicioFoto } from "./servicios/foto";

export { reglasCandidato } from "./permisos";
export {
  buscarVacantes,
  hayFiltros,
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
export { TAMANO_MAXIMO_FOTO } from "./servicios/foto";
export { aDatosPlantilla } from "./servicios/plantilla";
export type { Certificacion, Cv, Experiencia, Formacion, TipoRenglon } from "./tipos";

/** Arma el servicio del CV con el cliente del usuario (RLS aplica). */
export function servicioDeCv(sesion: Sesion, env: object) {
  return crearServicioCv({ repo: crearRepositorioCv(sesion, env) });
}

/** Arma el servicio de la foto con el cliente del usuario (las políticas de Storage aplican). */
export function servicioDeFoto(sesion: Sesion, env: object) {
  return crearServicioFoto({ repo: crearRepositorioFoto(sesion, env) });
}
