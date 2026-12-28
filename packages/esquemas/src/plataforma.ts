import { z } from "zod";
import { obligatoria } from "./acceso";
import { casilla, correo } from "./comunes";

// Panel de administración (Parte C): revisión de empresas (RF-95 a RF-97).

const nota = z
  .string()
  .trim()
  .max(500, { error: "Puedes escribir hasta 500 caracteres" })
  .default("");

/**
 * La decisión sobre una empresa, una sucursal nueva o un RFC nuevo. `version` identifica lo que vio
 * quien revisa: si la empresa lo cambió después, el servidor pide revisarlo otra vez.
 */
export const esquemaResolucion = z
  .object({
    tipo: z.enum(["organizacion", "sucursal", "rfc"], { error: "No reconocemos esa revisión" }),
    id: z.uuid({ error: "No reconocemos esa revisión" }),
    version: z.string().min(1, { error: "Recarga la página y vuelve a intentar" }).max(200),
    resultado: z.enum(["aprobada", "correccion_pedida", "rechazada"], {
      error: "Elige qué decidiste",
    }),
    nota,
  })
  .refine((d) => d.resultado === "aprobada" || d.nota !== "", {
    path: ["nota"],
    error: "Escribe el motivo. La empresa lo va a leer",
  })
  .refine((d) => d.resultado !== "correccion_pedida" || d.tipo === "organizacion", {
    path: ["resultado"],
    error: "Aquí solo puedes aprobar o rechazar",
  });

/** Vacante en revisión o cambio a algo ya aprobado. `version` es lo que vio quien decide. */
export const esquemaModeracion = z
  .object({
    version: z.string().min(1, { error: "Recarga la página y vuelve a intentar" }).max(200),
    resultado: z.enum(["aprobada", "rechazada"], { error: "Elige qué decidiste" }),
    nota,
  })
  .refine((d) => d.resultado === "aprobada" || d.nota !== "", {
    path: ["nota"],
    error: "Escribe el motivo. La empresa lo va a leer",
  });

/** Llamada al teléfono público de la empresa. Es una nota interna. */
export const esquemaLlamada = z.object({
  resultado: z.enum(["aprobada", "rechazada"], { error: "Elige cómo salió la llamada" }),
  nota: nota.refine((v) => v !== "", {
    error: "Escribe a qué número llamaste y con quién hablaste",
  }),
});

/** Qué se revisó de una empresa que apareció en la lista 69-B. Es una nota interna. */
export const esquemaRevision69b = z.object({
  nota: nota.refine((v) => v !== "", { error: "Escribe qué revisaste y qué decidiste" }),
});

/**
 * Pausar, suspender o reactivar una empresa. `desde` es el estado que vio quien decide: si alguien lo
 * cambió después, el servidor pide revisarlo otra vez.
 */
export const esquemaSeguridad = z
  .object({
    desde: z.enum(["normal", "pausada", "suspendida", "cierre_solicitado"], {
      error: "Recarga la página y vuelve a intentar",
    }),
    estado: z.enum(["normal", "pausada", "suspendida"], { error: "Elige qué quieres hacer" }),
    nota,
  })
  .refine((d) => d.estado === "normal" || d.nota !== "", {
    path: ["nota"],
    error: "Escribe el motivo. La empresa lo va a leer",
  });

const motivo = nota.refine((v) => v !== "", { error: "Escribe el motivo" });

/** Suspender o reactivar una cuenta. El motivo siempre es obligatorio (RF-81). */
export const esquemaEstadoCuenta = z.object({
  estado: z.enum(["suspendido", "activo"], { error: "Recarga la página y vuelve a intentar" }),
  nota: motivo,
});

export const esquemaBorrarOtraCuenta = z.object({
  nota: motivo,
  confirmo: obligatoria("Marca la casilla para confirmar"),
});

/** Parte del nombre o del correo de una persona. */
export const esquemaBuscarCuenta = z.object({
  buscar: z
    .string({ error: "Escribe un nombre o un correo" })
    .trim()
    .min(3, { error: "Escribe al menos 3 letras" })
    .max(120, { error: "Usa 120 caracteres o menos" }),
});

const meta = z.coerce
  .number({ error: "Escribe un número" })
  .int({ error: "Escribe un número entero" })
  .min(1, { error: "La meta es de al menos 1" })
  .max(1_000_000, { error: "Escribe un número menor" });

/** Las metas del tablero (RF-80). */
export const esquemaMetas = z.object({ empresas: meta, candidatos: meta });

/** Lo que cuenta en la coincidencia (RF-34). El sector no lleva peso: es obligatorio. */
export const CLAVES_PESO = [
  "zona",
  "turno",
  "sueldo",
  "habilidades",
  "experiencia",
  "escolaridad",
] as const;
export type ClavePeso = (typeof CLAVES_PESO)[number];

const peso = z
  .string({ error: "Escribe un número" })
  .trim()
  .regex(/^(\d{1,2}|100)$/, { error: "Escribe un número entero, de 0 a 100", abort: true })
  .transform(Number);

export const esquemaPesos = z
  .object({
    zona: peso,
    turno: peso,
    sueldo: peso,
    habilidades: peso,
    experiencia: peso,
    escolaridad: peso,
  })
  .superRefine((pesos, ctx) => {
    const suma = CLAVES_PESO.reduce((total, clave) => total + pesos[clave], 0);
    if (suma !== 100) {
      ctx.addIssue({
        code: "custom",
        message: `Deben sumar 100. Ahora suman ${suma}.`,
      });
    }
  });

/** Lo que un administrador puede bajar en CSV (RF-85). */
export const LISTAS = ["candidatos", "empresas", "vacantes"] as const;
export const esquemaLista = z.enum(LISTAS);
export type Lista = z.output<typeof esquemaLista>;

/** Reportar una vacante o a un candidato. La base decide si ese motivo le toca (RF-100). */
export const esquemaReporte = z.object({
  motivo: z
    .string({ error: "Elige qué pasó" })
    .regex(/^[a-z_]{3,41}$/, { error: "Elige qué pasó" }),
  relato: z
    .string({ error: "Cuéntanos qué pasó" })
    .trim()
    .min(10, { error: "Cuéntanos un poco más: qué pasó" })
    .max(1500, { error: "Puedes escribir hasta 1,500 caracteres" }),
  ocurrio: z.preprocess(
    (v) => (v === "" ? undefined : v),
    z.iso.date({ error: "Revisa la fecha" }).optional(),
  ),
});

/** Cerrar un reporte o corregir su resultado. `nota` es interna; `mensaje` le llega a la empresa. */
export const esquemaResolverReporte = z.object({
  resultado: z.enum(["procede", "no_procede"], { error: "Elige qué decidiste" }),
  nota: nota.refine((v) => v !== "", { error: "Escribe qué revisaste y qué decidiste" }),
  mensaje: nota,
});

/** Marcar como leída la respuesta de una empresa a un reporte. */
export const esquemaRevisarRespuesta = z.object({ respuesta: z.uuid() });

/** Pausar o reactivar la vacante o la sucursal de un reporte. */
export const esquemaPausa = z
  .object({
    que: z.enum(["vacante", "sucursal"]),
    estado: z.enum(["pausada", "normal"], { error: "Recarga la página y vuelve a intentar" }),
    nota,
  })
  .refine((d) => d.estado === "normal" || d.nota !== "", {
    path: ["nota"],
    error: "Escribe el motivo. La empresa lo va a leer",
  });

/** Los estados de una solicitud de headhunting (RF-71). */
export const ESTADOS_HEADHUNTING = [
  "recibida",
  "en_busqueda",
  "terna_lista",
  "cerrada",
  "cancelada",
] as const;
export type EstadoHeadhunting = (typeof ESTADOS_HEADHUNTING)[number];
const estadoHeadhunting = z.enum(ESTADOS_HEADHUNTING, {
  error: "Recarga la página y vuelve a intentar",
});

/** Mover una solicitud. `de` es lo que vio quien decide; `nota` es interna; `mensaje` le llega a la empresa. */
export const esquemaMoverHeadhunting = z
  .object({
    de: estadoHeadhunting,
    a: estadoHeadhunting,
    resultado: z.enum(["ganada", "perdida"], { error: "Elige cómo terminó" }).optional(),
    nota,
    mensaje: nota,
  })
  .refine((d) => (d.a === "cerrada") === (d.resultado !== undefined), {
    path: ["resultado"],
    error: "Elige cómo terminó",
  })
  .refine((d) => d.a !== "cancelada" || d.mensaje !== "", {
    path: ["mensaje"],
    error: "Escribe el motivo. La empresa lo va a leer",
  });
export type DatosMoverHeadhunting = z.output<typeof esquemaMoverHeadhunting>;

export const esquemaNotaHeadhunting = z.object({
  nota: nota.refine((v) => v !== "", { error: "Escribe la nota" }),
});

/** Una persona de la terna (RF-72). El correo solo si tiene cuenta. */
export const esquemaPersonaDeTerna = z.object({
  nombre: z
    .string()
    .trim()
    .min(2, { error: "Escribe su nombre" })
    .max(120, { error: "El nombre es muy largo" }),
  resumen: z
    .string()
    .trim()
    .min(10, { error: "Cuenta un poco más (al menos 10 caracteres)" })
    .max(2000, { error: "Hasta 2000 caracteres" }),
  correo: z.union([z.literal(""), correo]).default(""),
  deAcuerdo: casilla.refine((v) => v, {
    error: "Confirma que está de acuerdo en que la presentemos",
  }),
});
export type DatosPersonaDeTerna = z.output<typeof esquemaPersonaDeTerna>;

export const esquemaQuitarDeTerna = z.object({ posicion: z.coerce.number().int().min(1).max(3) });

const minusculas = z.string().trim().toLowerCase();

/** Un renglón del archivo de pre-registros de la landing. */
export const esquemaPreregistro = z.object({
  numero: z
    .string()
    .regex(/^[0-9]{1,7}$/)
    .transform(Number)
    .pipe(z.number().int().positive()),
  tipo: minusculas.pipe(z.enum(["candidato", "empresa"])),
  correo: minusculas.pipe(z.email().max(254)),
  sector: minusculas
    .pipe(z.enum(["salud", "restaurantes", "escuelas", "otro", ""]))
    .transform((s) => (s === "" ? null : s)),
});

export const esquemaVaciar = z.object({
  confirmo: obligatoria("Marca la casilla para confirmar"),
});

/** Filtros de la bitácora. Vienen en la dirección: lo que no sirve se ignora. */
export const esquemaFiltrosBitacora = z.object({
  tema: z
    .enum(["empresas", "cuentas", "documentos", "postulaciones", "entradas", "sistema"])
    .optional()
    .catch(undefined),
  quien: z.enum(["admin", "empresa", "candidato", "app"]).optional().catch(undefined),
  desde: z.iso.date().optional().catch(undefined),
  hasta: z.iso.date().optional().catch(undefined),
  /** Una cuenta o una empresa. */
  sobre: z.uuid().optional().catch(undefined),
  /** El último renglón de la página anterior. */
  antes: z.coerce
    .number()
    .int()
    .positive()
    .max(Number.MAX_SAFE_INTEGER)
    .optional()
    .catch(undefined),
});

/** Buscar una empresa por su nombre o su RFC. */
export const esquemaBuscarEmpresa = z.string().trim().min(2).max(80);

export type DatosEstadoCuenta = z.output<typeof esquemaEstadoCuenta>;
export type DatosMetas = z.output<typeof esquemaMetas>;
export type PesosCoincidencia = z.output<typeof esquemaPesos>;
export type DatosReporte = z.output<typeof esquemaReporte>;
export type DatosResolverReporte = z.output<typeof esquemaResolverReporte>;
export type DatosPausa = z.output<typeof esquemaPausa>;
export type FiltrosBitacora = z.output<typeof esquemaFiltrosBitacora>;
export type DatosSeguridad = z.output<typeof esquemaSeguridad>;
export type DatosRevision69b = z.output<typeof esquemaRevision69b>;
export type DatosModeracion = z.output<typeof esquemaModeracion>;
export type DatosResolucion = z.output<typeof esquemaResolucion>;
export type DatosLlamada = z.output<typeof esquemaLlamada>;

const frecuenciaAvisos = z.enum(["siempre", "diario", "nunca"], { error: "Elige una opción" });

/** Qué tan seguido quiere los correos que se pueden apagar (RF-62), por categoría. */
export const esquemaPreferenciasAvisos = z.object({
  /** Candidato: cambios en las suyas. */
  postulaciones: frecuenciaAvisos.optional(),
  /** Candidato: vacantes para él. */
  vacantes: frecuenciaAvisos.optional(),
  /** Empresa: quién llegó. */
  postulantes: frecuenciaAvisos.optional(),
  /** Administrador: qué hay por revisar. */
  administracion: frecuenciaAvisos.optional(),
});

/** Llave del enlace "Dejar de recibir estos correos". */
export const esquemaLlaveDeBaja = z.uuid();

export type FrecuenciaAvisos = z.output<typeof frecuenciaAvisos>;
export type PreferenciasAvisos = z.output<typeof esquemaPreferenciasAvisos>;
export type CategoriaAvisos = keyof PreferenciasAvisos;

/** RF-61: hasta qué aviso ya se vio (la fecha del más reciente en pantalla). */
export const esquemaAvisosVistos = z.object({
  hasta: z.iso.datetime({ offset: true, error: "Recarga la página y vuelve a intentar" }),
});
