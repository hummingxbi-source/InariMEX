import type {
  DatosConfirmar,
  DatosConfirmarCodigo,
  DatosEntrar,
  DatosEntrarConCodigo,
  DatosPedirCodigo,
  DatosRecuperar,
  DatosReenviarConfirmacion,
  DatosRegistro,
  DatosRestablecer,
} from "@inarimex/esquemas";
import {
  DemasiadasPeticiones,
  EntradaInvalida,
  huella,
  type Rol,
  type Sesion,
  sesionDesdeTokens,
} from "../../../nucleo";
import type { RepositorioAuth } from "../repositorios/auth";
import type { RepositorioCodigos } from "../repositorios/codigos";

/**
 * Reglas del acceso: registrarse, confirmar el correo, entrar, recuperar y restablecer
 * contraseña, salir.
 * No lee cookies ni encabezados: recibe datos ya validados y devuelve la sesión.
 */
export type DependenciasAcceso = {
  auth: RepositorioAuth;
  verificarHumano: (token: string, ip: string | null) => Promise<boolean>;
  limitar: (clave: string) => Promise<void>;
  codigos: RepositorioCodigos;
  /** Solo cuenta: no lleva el correo ni la conexión. */
  contarFallido: (tipo: "contrasena" | "codigo") => Promise<void>;
  /** Origen de la app, para armar el enlace del correo de recuperación. */
  urlBase: string;
};

export const MENSAJES_ACCESO = {
  credenciales: "El correo o la contraseña no coinciden. Revísalos e intenta de nuevo.",
  correoSinConfirmar: "Primero confirma tu correo: te enviamos un enlace cuando creaste tu cuenta.",
  humano: "No pudimos confirmar que eres una persona. Intenta de nuevo.",
  enlaceInvalido: "Este enlace ya se usó o venció. Pide uno nuevo.",
  codigoInvalido: "Ese código no coincide o ya venció. Revísalo o pide uno nuevo.",
  muchosCodigos: "Llevas varios intentos. Espera una hora y pide otro código.",
  confirmacionInvalida:
    "Este enlace ya se usó o venció. Si ya confirmaste tu correo, inicia sesión.",
  contrasenaDebil:
    "Esa contraseña es fácil de adivinar o ya se filtró en otro sitio. Usa una distinta.",
  mismaContrasena: "Usa una contraseña distinta a la anterior.",
  muchosRegistros: "Ya enviamos varios correos hace poco. Espera unos minutos e intenta de nuevo.",
} as const;

/**
 * Versión de cada documento que la persona acepta al registrarse (RNF-40).
 * PENDIENTE: cambiar la fecha cada vez que se publique una versión nueva del Aviso de privacidad
 * o de los Términos (todavía no están publicados en la app).
 */
export const VERSIONES_LEGALES = {
  aviso_privacidad: "2026-12-08",
  terminos: "2026-12-08",
  mayoria_de_edad: "2026-12-08",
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

  /** El código abre la sesión. Todos los códigos pasan por aquí: así ninguno se puede adivinar. */
  async function abrirConCodigo(
    { correo, codigo }: DatosConfirmarCodigo,
    recordar: boolean,
    ip: string | null,
  ): Promise<Sesion> {
    await deps.limitar(`ip:${ip ?? "sin-ip"}`);
    await deps.limitar(`correo:${await huella(correo)}`);
    if (!(await deps.codigos.contar(correo, "intento"))) {
      await deps.contarFallido("codigo");
      throw new EntradaInvalida({ codigo: MENSAJES_ACCESO.muchosCodigos });
    }
    const resultado = await deps.auth.confirmarConCodigo(correo, codigo);
    const sesion = resultado.ok ? sesionDesdeTokens(resultado.tokens, { recordar }) : null;
    if (!sesion) {
      await deps.contarFallido("codigo");
      throw new EntradaInvalida({ codigo: MENSAJES_ACCESO.codigoInvalido });
    }
    return sesion;
  }

  return {
    /**
     * Crea la cuenta y manda el correo de confirmación (NT-01). Responde lo mismo si el correo
     * ya tenía cuenta: la pantalla dice "si ya tenías cuenta, inicia sesión" sin confirmarlo.
     */
    async registrar(datos: DatosRegistro, ip: string | null): Promise<void> {
      await deps.limitar(`ip:${ip ?? "sin-ip"}`);
      await deps.limitar(`correo:${await huella(datos.correo)}`);
      await exigirHumano(datos.tokenHumano, ip);

      const resultado = await deps.auth.registrarCuenta({
        correo: datos.correo,
        contrasena: datos.contrasena,
        rol: datos.rol,
        nombre: datos.nombre,
        consentimientos: VERSIONES_LEGALES,
        urlDeRegreso: `${deps.urlBase}/confirmar`,
        ...(datos.busquedaSector
          ? {
              busqueda: {
                sector: datos.busquedaSector,
                puesto: datos.busquedaPuesto ?? "",
                municipio: datos.busquedaMunicipio ?? "",
              },
            }
          : {}),
      });
      if (resultado.ok) return;
      switch (resultado.motivo) {
        case "contrasena_debil":
          throw new EntradaInvalida({ contrasena: MENSAJES_ACCESO.contrasenaDebil });
        case "limite":
          throw new EntradaInvalida({ formulario: MENSAJES_ACCESO.muchosRegistros });
        default:
          throw new Error("No se pudo crear la cuenta en Supabase Auth");
      }
    },

    /** El enlace del correo de confirmación abre la sesión. */
    async confirmar(datos: DatosConfirmar, ip: string | null): Promise<Sesion> {
      await deps.limitar(`ip:${ip ?? "sin-ip"}`);
      const resultado = await deps.auth.confirmarCorreo(datos.tokenHash);
      const sesion = resultado.ok ? sesionDesdeTokens(resultado.tokens, { recordar: false }) : null;
      if (!sesion) throw new EntradaInvalida({ formulario: MENSAJES_ACCESO.confirmacionInvalida });
      return sesion;
    },

    /** El código de 6 números del correo abre la sesión sin salir de la app. */
    confirmarConCodigo: (datos: DatosConfirmarCodigo, ip: string | null) =>
      abrirConCodigo(datos, true, ip),

    /** Manda un código para entrar sin contraseña. Responde igual exista o no la cuenta. */
    async pedirCodigo({ correo, tokenHumano }: DatosPedirCodigo, ip: string | null): Promise<void> {
      await deps.limitar(`ip:${ip ?? "sin-ip"}`);
      await deps.limitar(`correo:${await huella(correo)}`);
      await exigirHumano(tokenHumano, ip);
      if (!(await deps.codigos.contar(correo, "envio"))) {
        throw new EntradaInvalida({ formulario: MENSAJES_ACCESO.muchosCodigos });
      }
      if (await deps.codigos.faltaConfirmar(correo)) {
        // Con `pedirCodigo` Supabase le cambiaría la contraseña. Este correo trae un código que sirve igual.
        await deps.auth.reenviarConfirmacion(correo, `${deps.urlBase}/confirmar`);
      } else {
        await deps.auth.pedirCodigo(correo);
      }
    },

    entrarConCodigo: (datos: DatosEntrarConCodigo, ip: string | null) =>
      abrirConCodigo(datos, datos.recordar, ip),

    /** Responde igual exista o no la cuenta (ARQUITECTURA 9.1). */
    async reenviarConfirmacion(datos: DatosReenviarConfirmacion, ip: string | null): Promise<void> {
      await deps.limitar(`ip:${ip ?? "sin-ip"}`);
      await deps.limitar(`correo:${await huella(datos.correo)}`);
      const resultado = await deps.auth.reenviarConfirmacion(
        datos.correo,
        `${deps.urlBase}/confirmar`,
      );
      if (resultado.limite)
        throw new EntradaInvalida({ formulario: MENSAJES_ACCESO.muchosRegistros });
    },

    async entrar(datos: DatosEntrar, ip: string | null): Promise<Sesion> {
      await deps.limitar(`ip:${ip ?? "sin-ip"}`);
      await deps.limitar(`correo:${await huella(datos.correo)}`);
      await exigirHumano(datos.tokenHumano, ip);

      const resultado = await deps.auth.entrarConContrasena(datos.correo, datos.contrasena);
      if (!resultado.ok) {
        switch (resultado.motivo) {
          case "credenciales":
            await deps.contarFallido("contrasena");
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
