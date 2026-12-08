// Núcleo del servidor (Parte C). Lo que A y B pueden usar desde rutas y servicios.
// Los clientes de Supabase no se exportan aquí: solo los repositorios los importan directo.
export { autorizar, definirRegla, type Regla, reglasBase, type Usuario } from "./autorizar";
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
export { verificarOrigen } from "./origen";
export { obtenerSesion, type ResultadoSesion } from "./sesion/obtener";
export { cookieDeCierre, cookieDeSesion, type Rol, type Sesion } from "./sesion/sesion";
