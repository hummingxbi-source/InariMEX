// Núcleo del servidor (Parte C). Lo que A y B pueden usar desde rutas y servicios.
// Los clientes de Supabase no se exportan aquí: solo los repositorios los importan directo.
export { autorizar, definirRegla, type Regla, reglasBase, type Usuario } from "./autorizar";
export {
  conEncabezadosDeSeguridad,
  generarNonce,
  PERMISOS_POR_DEFECTO,
  politicaDeContenido,
} from "./encabezados";
export { leerEntorno } from "./entorno";
export {
  aRespuesta,
  DemasiadasPeticiones,
  EntradaInvalida,
  ErrorDeApp,
  NoAutenticado,
  NoEncontrado,
  Prohibido,
} from "./errores";
export { errorDeFormulario, type RespuestaDeFormulario } from "./formularios";
export { crearLimite, huella, ipDe, type Limitador } from "./limites";
export { verificarOrigen } from "./origen";
export { dispositivoDe, nombreDeDispositivo } from "./sesion/dispositivo";
export { obtenerSesion, type ResultadoSesion } from "./sesion/obtener";
export {
  cookieDeCierre,
  cookieDeSesion,
  type Rol,
  type Sesion,
  sesionDesdeTokens,
  type TokensDeSupabase,
} from "./sesion/sesion";
export { verificarTurnstile } from "./turnstile";
export { datosDeFormulario, validar } from "./validar";
