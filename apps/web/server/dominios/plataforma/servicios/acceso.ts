import type { DatosEntrar, DatosRecuperar, DatosRestablecer } from "@inarimex/esquemas";
import {
  DemasiadasPeticiones,
  EntradaInvalida,
  huella,
  type Rol,
  type Sesion,
  sesionDesdeTokens,
} from "../../../nucleo";
import type { RepositorioAuth } from "../repositorios/auth";

/**
 * Reglas del acceso: entrar, recuperar y restablecer contraseña, salir.
 * No lee cookies ni encabezados: recibe datos ya validados y devuelve la sesión.
 */
export type DependenciasAcceso = {
  auth: RepositorioAuth;
  verificarHumano: (token: string, ip: string | null) => Promise<boolean>;
  limitar: (clave: string) => Promise<void>;
  /** Origen de la app, para armar el enlace del correo de recuperación. */
  urlBase: string;
};

export const MENSAJES_ACCESO = {
  credenciales: "El correo o la contraseña no coinciden. Revísalos e intenta de nuevo.",
  correoSinConfirmar: "Primero confirma tu correo: te enviamos un enlace cuando creaste tu cuenta.",
  humano: "No pudimos confirmar que eres una persona. Intenta de nuevo.",
  enlaceInvalido: "Este enlace ya se usó o venció. Pide uno nuevo.",
  contrasenaDebil: "Esa contraseña es muy fácil de adivinar. Usa una más larga o distinta.",
  mismaContrasena: "Usa una contraseña distinta a la anterior.",
} as const;

const DESTINO_POR_ROL: Record<Rol, string> = {
  candidato: "/candidato",
  empresa: "/empresa",
  admin: "/admin",
};

/** A dónde mandar a alguien que acaba de entrar. Solo rutas internas: evita redirecciones abiertas. */
export function destinoTrasEntrar(rol: Rol, siguiente?: string | null): string {
  return esRutaInterna(siguiente) ? siguiente : DESTINO_POR_ROL[rol];
}

function esRutaInterna(ruta: string | null | undefined): ruta is string {
  if (!ruta?.startsWith("/") || ruta.startsWith("//") || ruta.includes("\\")) return false;
  // Sin caracteres de control (saltos de línea, tabuladores…).
  return [...ruta].every(
    (caracter) => caracter.charCodeAt(0) > 0x1f && caracter.charCodeAt(0) !== 0x7f,
  );
}

export function crearServicioAcceso(deps: DependenciasAcceso) {
  async function exigirHumano(token: string, ip: string | null) {
    if (!(await deps.verificarHumano(token, ip))) {
      throw new EntradaInvalida({ formulario: MENSAJES_ACCESO.humano });
    }
  }

  return {
    async entrar(datos: DatosEntrar, ip: string | null): Promise<Sesion> {
      await deps.limitar(`ip:${ip ?? "sin-ip"}`);
      await deps.limitar(`correo:${await huella(datos.correo)}`);
      await exigirHumano(datos.tokenHumano, ip);

      const resultado = await deps.auth.entrarConContrasena(datos.correo, datos.contrasena);
      if (!resultado.ok) {
        switch (resultado.motivo) {
          case "credenciales":
            throw new EntradaInvalida({ formulario: MENSAJES_ACCESO.credenciales });
          case "correo_sin_confirmar":
            throw new EntradaInvalida({ formulario: MENSAJES_ACCESO.correoSinConfirmar });
          case "limite":
            throw new DemasiadasPeticiones(60);
          default:
            throw new Error("No se pudo iniciar sesión con Supabase Auth");
        }
      }

      const sesion = sesionDesdeTokens(resultado.tokens, { recordar: datos.recordar });
      // Una cuenta sin rol no se distingue de una contraseña equivocada.
      if (!sesion) throw new EntradaInvalida({ formulario: MENSAJES_ACCESO.credenciales });
      return sesion;
    },

    async pedirRecuperacion(datos: DatosRecuperar, ip: string | null): Promise<void> {
      await deps.limitar(`ip:${ip ?? "sin-ip"}`);
      await deps.limitar(`correo:${await huella(datos.correo)}`);
      await exigirHumano(datos.tokenHumano, ip);
      // Mismo resultado exista o no la cuenta (ARQUITECTURA 9.1).
      await deps.auth.pedirRecuperacion(datos.correo, `${deps.urlBase}/restablecer`);
    },

    async restablecer(datos: DatosRestablecer, ip: string | null): Promise<Sesion> {
      await deps.limitar(`ip:${ip ?? "sin-ip"}`);
      const resultado = await deps.auth.restablecerContrasena(datos.tokenHash, datos.contrasena);
      if (!resultado.ok) {
        switch (resultado.motivo) {
          case "enlace_invalido":
            throw new EntradaInvalida({ formulario: MENSAJES_ACCESO.enlaceInvalido });
          case "contrasena_debil":
            throw new EntradaInvalida({ contrasena: MENSAJES_ACCESO.contrasenaDebil });
          case "misma_contrasena":
            throw new EntradaInvalida({ contrasena: MENSAJES_ACCESO.mismaContrasena });
          default:
            throw new Error("No se pudo cambiar la contraseña en Supabase Auth");
        }
      }
      const sesion = sesionDesdeTokens(resultado.tokens, { recordar: false });
      if (!sesion) throw new EntradaInvalida({ formulario: MENSAJES_ACCESO.enlaceInvalido });
      return sesion;
    },

    async salir(sesion: Sesion): Promise<void> {
      await deps.auth.cerrarSesion(sesion.tokenAcceso);
    },
  };
}

export type ServicioAcceso = ReturnType<typeof crearServicioAcceso>;
