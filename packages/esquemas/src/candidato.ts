import { z } from "zod";
import { casilla } from "./comunes";

// Contratos de la Parte A (candidato). Entradas de formularios del asistente de CV (RF-10) y
// salidas que ve el propio candidato. El servidor valida siempre, aunque el navegador ya lo haya hecho.

export const SECTORES = ["salud", "restaurantes", "escuelas"] as const;
export const TURNOS = ["matutino", "vespertino", "nocturno", "mixto", "fines_de_semana"] as const;
export const DISPONIBILIDADES = ["inmediata", "15_dias", "1_mes"] as const;
export const TRASLADOS = [15, 30, 45, 60] as const;
export const GRADOS = [
  "primaria",
  "secundaria",
  "preparatoria",
  "tecnico",
  "licenciatura",
  "maestria",
  "doctorado",
] as const;
export const DISENOS = ["clasico", "moderno", "compacto"] as const;

export type Sector = (typeof SECTORES)[number];
export type Turno = (typeof TURNOS)[number];
export type Disponibilidad = (typeof DISPONIBILIDADES)[number];
export type Grado = (typeof GRADOS)[number];
export type Diseno = (typeof DISENOS)[number];

/** Texto obligatorio, sin espacios sobrantes. */
const texto = (nombre: string, min: number, max: number) =>
  z
    .string({ error: `Escribe ${nombre}` })
    .trim()
    .min(1, `Escribe ${nombre}`)
    .min(min, `Escribe al menos ${min} caracteres`)
    .max(max, `Usa ${max} caracteres o menos`);

/** Texto opcional: vacío se vuelve null. */
const textoOpcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Usa ${max} caracteres o menos`)
    .optional()
    .transform((v) => (v ? v : null));

/** Número opcional que llega como texto de formulario. Vacío se vuelve null. */
const enteroOpcional = (min: number, max: number, mensaje: string) =>
  z
    .union([z.string(), z.number()])
    .optional()
    .transform((v) =>
      v === undefined || v === "" ? null : Number(String(v).replace(/[,$\s]/g, "")),
    )
    .refine((v) => v === null || (Number.isInteger(v) && v >= min && v <= max), mensaje);

/** "AAAA-MM" de un <input type="month">, convertido a "AAAA-MM-01". */
const mes = (mensaje: string) =>
  z
    .string({ error: mensaje })
    .regex(/^(19[5-9][0-9]|20[0-9]{2})-(0[1-9]|1[0-2])$/, mensaje)
    .transform((v) => `${v}-01`);

/** Lista separada por comas (campo de texto) o arreglo; sin vacíos ni repetidos. */
const listaDeTextos = (maximo: number, largo: number, nombre: string) =>
  z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((v) => {
      const crudos = Array.isArray(v) ? v : (v ?? "").split(",");
      const vistos = new Set<string>();
      const limpios: string[] = [];
      for (const crudo of crudos) {
        const limpio = crudo.trim().replace(/\s+/g, " ");
        if (limpio && !vistos.has(limpio.toLowerCase())) {
          vistos.add(limpio.toLowerCase());
          limpios.push(limpio);
        }
      }
      return limpios;
    })
    .refine((l) => l.length <= maximo, `Agrega ${maximo} ${nombre} o menos`)
    .refine(
      (l) => l.every((t) => t.length <= largo),
      `Cada una debe tener ${largo} caracteres o menos`,
    );

// ------------------------------------------------------------------------------------------------
// Paso 1 · Datos
// ------------------------------------------------------------------------------------------------
export const esquemaCvDatos = z.object({
  nombre: texto("tu nombre", 2, 120),
  celular: z
    .string({ error: "Escribe tu celular" })
    .transform((v) => v.replace(/[\s\-().]/g, "").replace(/^\+?52/, ""))
    .pipe(z.string().regex(/^[0-9]{10}$/, "Escribe tu celular a 10 dígitos")),
  municipio: texto("tu municipio o alcaldía", 2, 120),
  /** RF-108: para la distancia. Opcionales, y la empresa no los ve (D-132). */
  codigoPostal: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || /^[0-9]{5}$/.test(v), "El código postal tiene 5 dígitos"),
  colonia: z
    .string()
    .trim()
    .max(120, "Usa 120 caracteres o menos")
    .optional()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || v.length >= 2, "Escribe al menos 2 caracteres"),
  sector: z.enum(SECTORES, { error: "Elige tu sector" }),
  puestoDeseado: texto("el puesto que buscas", 2, 120),
});

// ------------------------------------------------------------------------------------------------
// Paso 2 · Experiencia
// ------------------------------------------------------------------------------------------------
export const esquemaExperiencia = z
  .object({
    puesto: texto("el puesto", 2, 120),
    empresa: texto("la empresa", 2, 120),
    inicio: mes("Elige el mes en que empezaste"),
    actual: casilla,
    fin: z.string().optional(),
    actividades: textoOpcional(600),
  })
  .transform((d, ctx) => {
    if (d.actual) return { ...d, fin: null };
    const fin = mes("Elige el mes en que terminaste").safeParse(d.fin);
    if (!fin.success) {
      ctx.addIssue({ code: "custom", path: ["fin"], message: "Elige el mes en que terminaste" });
      return z.NEVER;
    }
    if (fin.data < d.inicio) {
      ctx.addIssue({ code: "custom", path: ["fin"], message: "Termina después de cuando empezó" });
      return z.NEVER;
    }
    return { ...d, fin: fin.data };
  })
  .transform(({ actual: _actual, ...resto }) => resto);

export const esquemaSinExperiencia = z.object({ sinExperiencia: casilla });

// ------------------------------------------------------------------------------------------------
// Paso 3 · Formación
// ------------------------------------------------------------------------------------------------
const anio = enteroOpcional(1950, 2100, "Escribe un año válido, por ejemplo 2019");

export const esquemaFormacion = z
  .object({
    grado: z.enum(GRADOS, { error: "Elige tu grado de estudios" }),
    escuela: texto("la escuela", 2, 160),
    carrera: textoOpcional(160),
    inicio: anio,
    fin: anio,
    enCurso: casilla,
    cedula: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? v : null))
      .refine((v) => v === null || /^[0-9]{7,8}$/.test(v), "La cédula tiene 7 u 8 dígitos"),
  })
  .refine((d) => d.inicio === null || d.fin === null || d.fin >= d.inicio, {
    path: ["fin"],
    message: "El año de fin va después del de inicio",
  })
  .transform((d) => (d.enCurso ? { ...d, fin: null } : d));

export const esquemaCertificacion = z.object({
  nombre: texto("el nombre del curso o certificación", 2, 160),
  emisor: textoOpcional(160),
  anio,
});

// ------------------------------------------------------------------------------------------------
// Paso 4 · Puesto
// ------------------------------------------------------------------------------------------------
export const esquemaCvPuesto = z
  .object({
    sueldoMin: enteroOpcional(0, 1_000_000, "Escribe una cantidad en pesos"),
    sueldoMax: enteroOpcional(0, 1_000_000, "Escribe una cantidad en pesos"),
    turnos: z
      .array(z.enum(TURNOS, { error: "Elige un turno de la lista" }))
      .min(1, "Elige al menos un turno")
      .transform((t) => [...new Set(t)]),
    disponibilidad: z.enum(DISPONIBILIDADES, { error: "Elige cuándo puedes empezar" }),
    trasladoMin: z.coerce
      .number({ error: "Elige cuánto tiempo puedes trasladarte" })
      .refine((v) => (TRASLADOS as readonly number[]).includes(v), "Elige un tiempo de la lista"),
    habilidades: listaDeTextos(20, 40, "habilidades"),
    idiomas: listaDeTextos(6, 40, "idiomas"),
    resumen: textoOpcional(400),
  })
  .refine((d) => d.sueldoMin === null || d.sueldoMax === null || d.sueldoMin <= d.sueldoMax, {
    path: ["sueldoMax"],
    message: "El máximo debe ser mayor o igual al mínimo",
  });

// ------------------------------------------------------------------------------------------------
// Paso 5 · Diseño y visibilidad
// ------------------------------------------------------------------------------------------------
export const esquemaCvDiseno = z.object({
  diseno: z.enum(DISENOS, { error: "Elige un diseño" }),
});

export const esquemaVisibilidad = z.object({ visible: casilla });

// ------------------------------------------------------------------------------------------------
// Quién ve mi CV (D-048)
// ------------------------------------------------------------------------------------------------
/** Lo que se busca llega en la dirección: si trae algo raro, se busca nada en vez de fallar. */
export const esquemaEmpresaBuscada = z.object({ empresa: z.string().trim().max(60).catch("") });

const empresaElegida = z.uuid({ error: "No encontramos esa empresa" });

export const esquemaPrivacidad = z.discriminatedUnion(
  "intencion",
  [
    esquemaVisibilidad.extend({ intencion: z.literal("visibilidad") }),
    z.object({ intencion: z.literal("ocultar"), empresa: empresaElegida }),
    z.object({ intencion: z.literal("mostrar"), empresa: empresaElegida }),
    z.object({ intencion: z.literal("sigo_buscando") }),
    z.object({ intencion: z.literal("ya_no_busco") }),
  ],
  { error: "Acción desconocida" },
);

/** Id de un renglón propio (experiencia, formación, certificación) que llega de un formulario. */
export const esquemaIdRenglon = z.object({
  id: z.uuid({ error: "No encontramos ese dato" }),
});

export type DatosCvDatos = z.output<typeof esquemaCvDatos>;
export type DatosExperiencia = z.output<typeof esquemaExperiencia>;
export type DatosFormacion = z.output<typeof esquemaFormacion>;
export type DatosCertificacion = z.output<typeof esquemaCertificacion>;
export type DatosCvPuesto = z.output<typeof esquemaCvPuesto>;
