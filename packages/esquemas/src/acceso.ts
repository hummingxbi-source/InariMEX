import { z } from "zod";
import { SECTORES } from "./candidato";
import { casilla, contrasenaNueva, correo } from "./comunes";

// Contratos de los formularios de acceso (Parte C). El servidor los valida siempre.

const tokenHumano = z
  .string({ error: "Confirma que eres una persona" })
  .min(1, "Confirma que eres una persona")
  .max(2048);

export const esquemaEntrar = z.object({
  correo,
  contrasena: z
    .string({ error: "Escribe tu contraseña" })
    .min(1, "Escribe tu contraseña")
    .max(200, "Usa 200 caracteres o menos"),
  recordar: casilla,
  tokenHumano,
  siguiente: z.string().max(500).optional(),
});

export const esquemaRecuperar = z.object({ correo, tokenHumano });

export const esquemaRestablecer = z
  .object({
    tokenHash: z.string({ error: "El enlace no es válido" }).min(10).max(500),
    contrasena: contrasenaNueva,
    confirmacion: z.string({ error: "Repite tu contraseña nueva" }),
  })
  .refine((datos) => datos.contrasena === datos.confirmacion, {
    path: ["confirmacion"],
    message: "Las contraseñas no coinciden",
  });

/** Casilla que hay que marcar para seguir. */
export const obligatoria = (mensaje: string) => casilla.refine((marcada) => marcada, mensaje);

/** RF-01 y RF-02: lo común a candidatos y empresas. Los datos propios de cada rol van aparte (A y B). */
export const esquemaRegistro = z.object({
  rol: z.enum(["candidato", "empresa"], { error: "Elige si buscas empleo o personal" }),
  nombre: z
    .string({ error: "Escribe tu nombre" })
    .trim()
    .min(1, "Escribe tu nombre")
    .max(120, "Usa 120 caracteres o menos"),
  correo,
  contrasena: contrasenaNueva,
  aceptaLegales: obligatoria("Para crear tu cuenta acepta el Aviso de privacidad y los Términos"),
  mayorDeEdad: obligatoria("Necesitas ser mayor de 18 años para crear una cuenta"),
  tokenHumano,
  /** Lo que eligió en "Vacantes cerca de ti" antes de registrarse. Opcional; se ignora si no sirve. */
  busquedaSector: z.enum(SECTORES).optional().catch(undefined),
  busquedaPuesto: z.string().trim().max(120).optional().catch(undefined),
  busquedaMunicipio: z.string().trim().max(120).optional().catch(undefined),
});

/**
 * "Vacantes cerca de ti" sin cuenta: sector, puesto y municipio que llegan en la URL.
 * Devuelve null si falta el sector o algo no sirve (la pantalla vuelve a preguntar).
 */
export const esquemaBusquedaPrevia = z.object({
  sector: z.enum(SECTORES),
  puesto: z.string().trim().max(120).default(""),
  municipio: z.string().trim().max(120).default(""),
});

const codigoDe6 = z
  .string({ error: "Escribe el código de 6 números" })
  .transform((texto) => texto.replace(/\D/g, ""))
  .pipe(z.string().length(6, "El código tiene 6 números"));

/** Código de 6 dígitos del correo de confirmación (se escribe sin salir de la app). */
export const esquemaConfirmarCodigo = z.object({ correo, codigo: codigoDe6 });

/** RF-03: entrar con un código por correo, sin contraseña. Primero se pide y luego se escribe. */
export const esquemaPedirCodigo = esquemaEntrar.omit({ contrasena: true });
export const esquemaEntrarConCodigo = esquemaConfirmarCodigo.extend({
  recordar: casilla,
  siguiente: z.string().max(500).optional(),
});
export type DatosPedirCodigo = z.infer<typeof esquemaPedirCodigo>;
export type DatosEntrarConCodigo = z.infer<typeof esquemaEntrarConCodigo>;

/** RF-05: código de la app autenticadora de un administrador. */
export const esquemaSegundoFactor = z.object({ codigo: codigoDe6 });

/** Volver a mandar el correo de confirmación. */
export const esquemaReenviarConfirmacion = z.object({ correo });

export const esquemaConfirmar = z.object({
  tokenHash: z.string({ error: "El enlace no es válido" }).min(10).max(500),
});

/** RF-06: borrar mi cuenta. */
export const esquemaBorrarCuenta = z.object({
  contrasena: z
    .string({ error: "Escribe tu contraseña" })
    .min(1, "Escribe tu contraseña")
    .max(200, "Usa 200 caracteres o menos"),
  confirmo: obligatoria("Marca la casilla para confirmar"),
});

/** RF-06: cambiar la contraseña desde la cuenta. */
export const esquemaCambiarContrasena = z
  .object({
    actual: z
      .string({ error: "Escribe tu contraseña actual" })
      .min(1, "Escribe tu contraseña actual")
      .max(200, "Usa 200 caracteres o menos"),
    contrasena: contrasenaNueva,
    confirmacion: z.string({ error: "Repite tu contraseña nueva" }),
  })
  .refine((datos) => datos.contrasena === datos.confirmacion, {
    path: ["confirmacion"],
    message: "Las contraseñas no coinciden",
  });

/** RF-06: cambiar el correo. Primero se piden los códigos y luego se escriben, uno por buzón. */
export const esquemaCambiarCorreo = z.object({
  correo,
  contrasena: z
    .string({ error: "Escribe tu contraseña" })
    .min(1, "Escribe tu contraseña")
    .max(200, "Usa 200 caracteres o menos"),
});
export const esquemaCodigoDeCorreo = z.object({
  buzon: z.enum(["actual", "nuevo"]),
  codigo: codigoDe6,
});

/** RF-06: descargar mis datos. */
export const esquemaDescargarDatos = esquemaBorrarCuenta.pick({ contrasena: true });

/** RF-06: cerrar un dispositivo, o todos menos el que se está usando. */
export const esquemaCerrarDispositivo = z.object({
  id: z.union([z.literal("todos"), z.uuid()], { error: "Elige cuál quieres cerrar" }),
});

export type DatosCerrarDispositivo = z.infer<typeof esquemaCerrarDispositivo>;
export type DatosDescargar = z.infer<typeof esquemaDescargarDatos>;
export type DatosCambiarCorreo = z.infer<typeof esquemaCambiarCorreo>;
export type DatosCodigoDeCorreo = z.infer<typeof esquemaCodigoDeCorreo>;
export type DatosCambiarContrasena = z.infer<typeof esquemaCambiarContrasena>;
export type DatosBorrarCuenta = z.infer<typeof esquemaBorrarCuenta>;
export type DatosEntrar = z.infer<typeof esquemaEntrar>;
export type DatosRecuperar = z.infer<typeof esquemaRecuperar>;
export type DatosRestablecer = z.infer<typeof esquemaRestablecer>;
export type DatosRegistro = z.infer<typeof esquemaRegistro>;
export type DatosConfirmar = z.infer<typeof esquemaConfirmar>;
export type BusquedaPrevia = z.infer<typeof esquemaBusquedaPrevia>;
export type DatosConfirmarCodigo = z.infer<typeof esquemaConfirmarCodigo>;
export type DatosReenviarConfirmacion = z.infer<typeof esquemaReenviarConfirmacion>;
export type DatosSegundoFactor = z.infer<typeof esquemaSegundoFactor>;
