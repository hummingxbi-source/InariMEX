import { z } from "zod";
import { GRADOS, SECTORES, type Sector, TURNOS } from "./candidato";
import { casilla, correo } from "./comunes";

// Contratos de la Parte B (empresa). Entradas del perfil de empresa (RF-02) y de publicar
// vacante (RF-20). Sin campos de edad, sexo, estado civil ni apariencia (RN-19).
// El servidor valida siempre, aunque el navegador ya lo haya hecho.

export const CONTRATOS = ["planta", "temporal", "por_proyecto", "honorarios"] as const;
export const PRESTACIONES = [
  "de_ley",
  "superiores",
  "vales",
  "comedor",
  "uniforme",
  "transporte",
  "seguro_gastos_medicos",
  "fondo_ahorro",
  "capacitacion",
] as const;
/** Experiencia mínima en meses (0 = sin experiencia). */
export const EXPERIENCIAS = [0, 6, 12, 24, 36, 60] as const;
/** Jornada de la vacante (RF-106). La base la pide en `vacantes.jornada`. */
export const JORNADAS = ["tiempo_completo", "medio_tiempo", "por_horas"] as const;
/**
 * Salario mínimo general mensual vigente desde el 1 de enero de 2027 (RF-106, SEGURIDAD-EMPRESAS
 * sección 8). La base lo refuerza en `privado.reglas_vacante` (config `vacantes.salario_minimo_mensual`);
 * aquí se revisa antes para dar un mensaje claro. Solo aplica a tiempo completo.
 */
export const SALARIO_MINIMO_MENSUAL = 10_588.65;
export const ESTADOS_VACANTE = [
  "borrador",
  "en_revision",
  "publicada",
  "pausada",
  "cerrada",
  "vencida",
] as const;

/** Semáforo de verificación de la empresa (EMPRESA-CIERRE 3.1). */
export const ESTADOS_VERIFICACION = [
  "sin_datos",
  "en_revision",
  "correccion_pedida",
  "rechazada",
  "verificada",
] as const;

export type EstadoVerificacion = (typeof ESTADOS_VERIFICACION)[number];
export type Contrato = (typeof CONTRATOS)[number];
export type Prestacion = (typeof PRESTACIONES)[number];
export type Jornada = (typeof JORNADAS)[number];
export type EstadoVacante = (typeof ESTADOS_VACANTE)[number];

/** Texto obligatorio, sin espacios sobrantes. */
const texto = (nombre: string, min: number, max: number) =>
  z
    .string({ error: `Escribe ${nombre}` })
    .trim()
    .min(1, `Escribe ${nombre}`)
    .min(min, `Escribe al menos ${min} caracteres`)
    .max(max, `Usa ${max} caracteres o menos`);

/** Texto opcional: vacío se vuelve null. */
const textoOpcional = (max: number, min = 1) =>
  z
    .string()
    .trim()
    .max(max, `Usa ${max} caracteres o menos`)
    .optional()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || v.length >= min, `Escribe al menos ${min} caracteres`);

/** Cantidad en pesos que llega como texto ("12,500" o "$12500"). */
const pesos = (mensaje: string) =>
  z
    .union([z.string(), z.number()], { error: mensaje })
    .transform((v) => String(v).replace(/[,$\s]/g, ""))
    .refine((v) => v !== "", mensaje)
    .transform(Number)
    .refine(
      (v) => Number.isInteger(v) && v >= 1000 && v <= 1_000_000,
      "Escribe el sueldo mensual en pesos, por ejemplo 12,000",
    );

/** Lista separada por comas; sin vacíos ni repetidos. */
const listaDeTextos = (maximo: number, largo: number) =>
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
    .refine((l) => l.length <= maximo, `Agrega ${maximo} o menos`)
    .refine(
      (l) => l.every((t) => t.length <= largo),
      `Cada una debe tener ${largo} caracteres o menos`,
    );

/** "Te faltan 2 dígitos": dice exactamente qué falta o sobra (RNF-05). */
const celular = z
  .string({ error: "Escribe tu celular" })
  .transform((v) => v.replace(/[\s\-().]/g, "").replace(/^\+?52(?=\d{10}$)/, ""))
  .pipe(
    z.string().superRefine((v, ctx) => {
      if (v === "") return void ctx.addIssue({ code: "custom", message: "Escribe tu celular" });
      if (!/^[0-9]+$/.test(v))
        return void ctx.addIssue({ code: "custom", message: "Escribe solo números" });
      const diferencia = 10 - v.length;
      if (diferencia === 0) return;
      const n = Math.abs(diferencia);
      const digitos = n === 1 ? "dígito" : "dígitos";
      ctx.addIssue({
        code: "custom",
        message:
          diferencia > 0
            ? `Te ${n === 1 ? "falta" : "faltan"} ${n} ${digitos}: el celular lleva 10`
            : `Te ${n === 1 ? "sobra" : "sobran"} ${n} ${digitos}: el celular lleva 10`,
      });
    }),
  );

// ------------------------------------------------------------------------------------------------
// Perfil de la empresa (RF-02). Se pide al entrar por primera vez, no en /registro (D-021).
// ------------------------------------------------------------------------------------------------
export const esquemaPerfilEmpresa = z.object({
  nombreComercial: texto("el nombre de tu empresa", 2, 120),
  sector: z.enum(SECTORES, { error: "Elige el sector" }),
  /** Se escribe después, en el perfil público; en el registro no se pide (D-073). */
  descripcion: textoOpcional(600, 10),
  /** "¿Tu sucursal es parte de una marca?" Opcional (RF-110). */
  marca: textoOpcional(120, 2),
  sede: textoOpcional(60, 2),
});

/**
 * Puesto y celular de quien usa la cuenta, con cualquier rol. En el registro van en la etapa de
 * verificación, porque son de la persona y no de la empresa (D-073).
 */
export const esquemaContactoEquipo = z.object({
  puesto: texto("tu puesto", 2, 120),
  celular,
});

// ------------------------------------------------------------------------------------------------
// Registro y verificación (RF-95, RF-110). Mismas reglas que la base (20261219120000).
// ------------------------------------------------------------------------------------------------
const RFC = /^[A-ZÑ&]{3,4}[0-9]{2}(0[1-9]|1[0-2])(0[1-9]|[12][0-9]|3[01])[A-Z0-9]{3}$/;
/** RFC genéricos del SAT (público en general y extranjeros): no identifican a nadie. */
const RFC_GENERICOS = ["XAXX010101000", "XEXX010101000"];

const codigoPostal = (nombre: string) =>
  z
    .string({ error: `Escribe ${nombre}` })
    .trim()
    .min(1, `Escribe ${nombre}`)
    .regex(/^[0-9]{5}$/, "El código postal tiene 5 números");

export const esquemaDatosFiscales = z.object({
  rfc: z
    .string({ error: "Escribe el RFC" })
    .transform((v) => v.toUpperCase().replace(/[\s\-.]/g, ""))
    .pipe(
      z
        .string()
        .min(1, "Escribe el RFC")
        .superRefine((v, ctx) => {
          if (v.length === 0 || v.length === 12 || v.length === 13) return;
          // Dice cuántos lleva: así se nota si falta o sobra uno (RNF-05).
          ctx.addIssue({
            code: "custom",
            message: `Llevas ${v.length} ${v.length === 1 ? "carácter" : "caracteres"}. El RFC tiene 12 (empresa) o 13 (persona física)`,
          });
        })
        .refine(
          (v) => ![12, 13].includes(v.length) || RFC.test(v),
          "Revisa el RFC: cópialo igual que en la constancia",
        )
        .refine(
          (v) => !RFC_GENERICOS.includes(v),
          "Ese es un RFC genérico. Escribe el de tu empresa",
        ),
    ),
  razonSocial: texto("el nombre o razón social", 2, 200),
  cpFiscal: codigoPostal("el código postal fiscal"),
});

/** Coordenada del pin del mapa. Vacía se vuelve null; fuera del rango de la base, error. */
const coordenada = (min: number, max: number) =>
  z
    .union([z.string(), z.number()])
    .optional()
    .transform((v) => (v === undefined || String(v).trim() === "" ? null : Number(v)))
    .refine(
      (v) => v === null || (Number.isFinite(v) && v >= min && v <= max),
      "Mueve el mapa hasta tu sucursal, en Ciudad de México o Estado de México",
    )
    .transform((v) => (v === null ? null : Math.round(v * 1e6) / 1e6));

/** Domicilio de una sucursal. Solo Ciudad de México (01 a 16) y Estado de México (50 a 57). */
export const esquemaDomicilio = z.object({
  domicilio: texto("la calle, el número y la colonia", 5, 200),
  municipio: texto("el municipio o alcaldía", 2, 120),
  cp: codigoPostal("el código postal").refine(
    (v) => !/^[0-9]{5}$/.test(v) || /^(0[1-9]|1[0-6]|5[0-7])/.test(v),
    "Por ahora solo trabajamos con sucursales en Ciudad de México y Estado de México",
  ),
  /** Donde quedó el pin del mapa (D-074). Opcional: sin mapa, la distancia sale del código postal. */
  latitud: coordenada(18, 21),
  longitud: coordenada(-101, -98),
});

/** Una sucursal de una empresa con varias: lleva nombre corto ("Neza"). */
export const esquemaSucursal = esquemaDomicilio.extend({
  nombreCorto: texto("cómo le dicen a esta sucursal", 2, 60),
  /** Al abrir la segunda: cómo le dicen a la que ya tenía. */
  nombreActual: textoOpcional(60, 2),
});

/** Cuando la que ya tenía todavía no tiene nombre, las dos lo necesitan para distinguirse. */
export const esquemaSucursalConActual = esquemaSucursal.extend({
  nombreActual: texto("cómo le dicen a la que ya tienes", 2, 60),
});

/** Id de una sucursal que llega en la URL. */
export const esquemaIdSucursal = z.uuid({ error: "No encontramos esa sucursal" });

// ------------------------------------------------------------------------------------------------
// Equipo y acceso (RF-104, RF-110, caminos 3 y 5)
// ------------------------------------------------------------------------------------------------
export const ROLES_EQUIPO = ["dueno", "encargado", "reclutador"] as const;
export type RolEquipo = (typeof ROLES_EQUIPO)[number];

const rolEquipo = z.enum(ROLES_EQUIPO, { error: "Elige qué podrá hacer" });
const sucursalesElegidas = z
  .array(z.uuid({ error: "Elige una sucursal de la lista" }))
  .max(100)
  .default([])
  .transform((ids) => [...new Set(ids)]);

/** El dueño ve todo: no lleva sucursales. */
const conSucursales = <T extends { rol: RolEquipo; sucursales: string[] }>(d: T): T =>
  d.rol === "dueno" ? { ...d, sucursales: [] } : d;

export const esquemaInvitar = z
  .object({ correo, rol: rolEquipo, sucursales: sucursalesElegidas })
  .transform(conSucursales);

export const esquemaAsignar = z
  .object({ rol: rolEquipo, sucursales: sucursalesElegidas })
  .transform(conSucursales);

export const esquemaPedirAcceso = esquemaDatosFiscales.pick({ rfc: true });

/** Id de una persona, invitación o solicitud. */
export const esquemaIdEquipo = z.uuid({ error: "No encontramos a esa persona" });

// ------------------------------------------------------------------------------------------------
// Publicar vacante (RF-20). Cada paso guarda el borrador.
// ------------------------------------------------------------------------------------------------
export const esquemaVacantePuesto = z.object({
  titulo: texto("el nombre del puesto", 3, 120),
  sector: z.enum(SECTORES, { error: "Elige el sector" }),
  area: textoOpcional(80, 2),
  plazas: z.coerce
    .number({ error: "Escribe cuántas personas buscas" })
    .int("Escribe un número entero")
    .min(1, "Busca al menos 1 persona")
    .max(500, "Hasta 500 plazas por vacante"),
  descripcion: texto("qué hará la persona", 30, 3000),
});

export const esquemaVacanteCondiciones = z
  .object({
    sueldoMin: pesos("Escribe el sueldo mínimo"),
    sueldoMax: pesos("Escribe el sueldo máximo"),
    jornada: z.enum(JORNADAS, { error: "Elige la jornada" }).default("tiempo_completo"),
    // Cuántas horas a la semana. Opcional, pero ayuda sobre todo en medio tiempo y por horas.
    horasSemana: z
      .union([z.literal(""), z.string(), z.number()])
      .optional()
      .transform((v) => {
        const s = String(v ?? "").trim();
        return s === "" ? null : Number(s);
      })
      .refine(
        (v) => v === null || (Number.isInteger(v) && v >= 1 && v <= 72),
        "Escribe las horas por semana, entre 1 y 72",
      ),
    turno: z.enum(TURNOS, { error: "Elige el turno" }),
    horario: textoOpcional(120, 2),
    contrato: z.enum(CONTRATOS, { error: "Elige el tipo de contrato" }),
    prestaciones: z
      .array(z.enum(PRESTACIONES, { error: "Elige prestaciones de la lista" }))
      .default([])
      .transform((p) => [...new Set(p)]),
    municipio: texto("el municipio o alcaldía", 2, 120),
    direccion: textoOpcional(200, 5),
    mostrarDireccion: casilla,
  })
  .refine((d) => d.sueldoMin <= d.sueldoMax, {
    path: ["sueldoMax"],
    // Con los dos sueldos ya se puede saber, aunque falte el resto.
    when: ({ value }) => {
      const d = value as { sueldoMin?: unknown; sueldoMax?: unknown };
      return Number(d.sueldoMin) >= 1000 && Number(d.sueldoMax) >= 1000;
    },
    message: "El máximo debe ser mayor o igual al mínimo",
  })
  // RF-106: tiempo completo nunca por debajo del salario mínimo. Medio tiempo y por horas se
  // pagan proporcional, así que no entran. La base lo revisa igual (sueldo_debajo_del_minimo).
  .refine((d) => d.jornada !== "tiempo_completo" || d.sueldoMin >= SALARIO_MINIMO_MENSUAL, {
    path: ["sueldoMin"],
    when: ({ value }) => {
      const d = value as { jornada?: unknown; sueldoMin?: unknown };
      return d.jornada === "tiempo_completo" && Number(d.sueldoMin) >= 1000;
    },
    message: `Por ley, una vacante de tiempo completo no puede ofrecer menos del salario mínimo ($${SALARIO_MINIMO_MENSUAL.toLocaleString("es-MX")} al mes).`,
  })
  .refine((d) => d.contrato === "honorarios" || d.prestaciones.length > 0, {
    path: ["prestaciones"],
    message: "Elige al menos las prestaciones de ley",
  })
  .refine((d) => !d.mostrarDireccion || d.direccion !== null, {
    path: ["direccion"],
    message: "Escribe la dirección o desmarca la casilla",
  });

export const esquemaVacanteRequisitos = z
  .object({
    escolaridadMin: z
      .union([z.literal(""), z.enum(GRADOS)], { error: "Elige la escolaridad de la lista" })
      .optional()
      .transform((v) => (v ? v : null)),
    experienciaMinMeses: z.coerce
      .number({ error: "Elige la experiencia" })
      .refine(
        (v) => (EXPERIENCIAS as readonly number[]).includes(v),
        "Elige una opción de la lista",
      ),
    habilidades: listaDeTextos(15, 40),
    pideVideo: casilla,
    preguntaVideo: textoOpcional(200, 5),
  })
  .refine((d) => !d.pideVideo || d.preguntaVideo !== null, {
    path: ["preguntaVideo"],
    message: "Escribe la pregunta que contestarán en el video",
  })
  .transform((d) => (d.pideVideo ? d : { ...d, preguntaVideo: null }));

// ------------------------------------------------------------------------------------------------
// Preguntas de descarte (RF-102). Hasta 5 por vacante, de Sí o No, con respuesta esperada. Llegan
// como JSON en un campo oculto. La base no deja cambiarlas si la vacante ya tiene postulantes.
// ------------------------------------------------------------------------------------------------
const unaPreguntaDescarte = z.object({
  texto: z
    .string({ error: "Escribe la pregunta" })
    .trim()
    .min(5, "Escribe al menos 5 caracteres")
    .max(200, "Usa 200 caracteres o menos"),
  respuestaEsperada: z.boolean({ error: "Elige la respuesta esperada" }),
});

export const esquemaPreguntasDescarte = z.preprocess(
  (v) => {
    if (typeof v !== "string" || v.trim() === "") return [];
    try {
      return JSON.parse(v);
    } catch {
      return v; // JSON inválido: deja que falle la validación del arreglo.
    }
  },
  z.array(unaPreguntaDescarte).max(5, "Hasta 5 preguntas de descarte"),
);

export type PreguntaDescarte = z.output<typeof unaPreguntaDescarte>;

/**
 * Filtro de palabras de RF-102 (SEGURIDAD-EMPRESAS §6): avisa, no bloquea. Por ley no se puede
 * pedir edad, sexo, estado civil ni embarazo (art. 133 LFT). Se compara sin mayúsculas ni acentos.
 * La lista se equivoca a propósito a favor de avisar; lo dudoso lo revisa Luis (panel de C).
 */
export const PALABRAS_DESCARTE = [
  "edad",
  "años cumplidos",
  "cuantos años",
  "embarazada",
  "embarazo",
  "soltera",
  "soltero",
  "casada",
  "casado",
  "estado civil",
  "sexo",
  "hombre o mujer",
  "religion",
  "buena presentacion",
  "antecedentes no penales",
] as const;

const sinAcentos = (t: string) =>
  t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

/** La primera palabra de la lista que aparezca en el texto, o null. Compara por palabra completa. */
export function palabraDescarteEn(texto: string): string | null {
  const limpio = sinAcentos(texto);
  for (const palabra of PALABRAS_DESCARTE) {
    const patron = new RegExp(`(^|[^a-z0-9])${sinAcentos(palabra)}([^a-z0-9]|$)`);
    if (patron.test(limpio)) return palabra;
  }
  return null;
}

// ------------------------------------------------------------------------------------------------
// Campos por sector (RF-111). Se guardan en `vacantes.campos_sector` (jsonb). Por ahora viven en
// código (no el catálogo RF-55): cada sector ve solo lo suyo, según el sector de la vacante.
// ------------------------------------------------------------------------------------------------
export const ESQUEMAS_GUARDIA = ["12x24", "12x36", "otra"] as const;
export const CEDULA = ["requerida", "no_requerida"] as const;
export const DIAS_DESCANSO = ["entre_semana", "fin_de_semana", "rotativo"] as const;
export const NIVELES_ESCOLARES = [
  "preescolar",
  "primaria",
  "secundaria",
  "preparatoria",
  "universidad",
] as const;
export const DURACIONES_ESCUELA = [
  "ciclo_completo",
  "semestre",
  "incapacidad",
  "indefinido",
] as const;

/** Cantidad opcional en pesos, sin exigir el mínimo de un sueldo (p. ej. propinas aproximadas). */
const pesosOpcional = z
  .union([z.literal(""), z.string(), z.number()])
  .optional()
  .transform((v) => {
    const s = String(v ?? "").replace(/[,$\s]/g, "");
    return s === "" ? null : Number(s);
  })
  .refine(
    (v) => v === null || (Number.isInteger(v) && v >= 0 && v <= 1_000_000),
    "Escribe una cantidad válida",
  );

export const esquemaCamposSalud = z
  .object({
    guardias: casilla,
    esquemaGuardia: z
      .union([z.literal(""), z.enum(ESQUEMAS_GUARDIA)])
      .optional()
      .transform((v) => (v ? v : null)),
    horarioGuardia: textoOpcional(80, 2),
    cedula: z.enum(CEDULA).default("no_requerida"),
  })
  .refine((d) => !d.guardias || d.esquemaGuardia !== null, {
    path: ["esquemaGuardia"],
    message: "Elige el esquema de la guardia",
  });

export const esquemaCamposRestaurantes = z.object({
  propinas: casilla,
  propinasAprox: pesosOpcional,
  turnoPartido: casilla,
  diaDescanso: z.enum(DIAS_DESCANSO).default("rotativo"),
  transporteCierre: casilla,
});

export const esquemaCamposEscuelas = z.object({
  nivel: z.enum(NIVELES_ESCOLARES, { error: "Elige el nivel escolar" }),
  materia: textoOpcional(80, 2),
  duracion: z.enum(DURACIONES_ESCUELA).default("indefinido"),
  inicio: textoOpcional(80, 2),
});

export type CamposSalud = z.output<typeof esquemaCamposSalud>;
export type CamposRestaurantes = z.output<typeof esquemaCamposRestaurantes>;
export type CamposEscuelas = z.output<typeof esquemaCamposEscuelas>;
export type CamposSector = CamposSalud | CamposRestaurantes | CamposEscuelas;

/** El esquema de campos que le toca a cada sector (el de la vacante, no el de la empresa). */
export function camposSectorDe(sector: Sector) {
  switch (sector) {
    case "salud":
      return esquemaCamposSalud;
    case "restaurantes":
      return esquemaCamposRestaurantes;
    default:
      return esquemaCamposEscuelas;
  }
}

/** Vacante nueva de quien atiende varias sucursales: además, en cuál. */
export const esquemaVacanteNueva = esquemaVacantePuesto.extend({
  sucursalId: z.uuid({ error: "Elige la sucursal" }),
});

/** Id de una vacante que llega en la URL. */
export const esquemaIdVacante = z.uuid({ error: "No encontramos esa vacante" });

/** Cambios de estado que la empresa puede pedir desde la pantalla (RF-22). */
export const esquemaAccionVacante = z.object({
  accion: z.enum(["publicar", "pausar", "reactivar", "cerrar"], {
    error: "No reconocemos esa acción",
  }),
});

/**
 * Acciones de la pantalla de una vacante (RF-21, RF-22): además de los cambios de estado, renovar
 * 30 días y duplicar. Al cerrar, `cubierta` dice si se cubrió dentro de InariMex (métrica).
 */
export const esquemaAccionDetalleVacante = z.object({
  accion: z.enum(["publicar", "pausar", "reactivar", "cerrar", "renovar", "duplicar"], {
    error: "No reconocemos esa acción",
  }),
  cubierta: z
    .enum(["si", "no"])
    .optional()
    .transform((v) => (v === undefined ? null : v === "si")),
});

/**
 * RF-42 · Mover a un postulante en el embudo. La base valida la transición (D-026); aquí solo se
 * aceptan los estados que la empresa puede pedir. La nota la ve el candidato en su línea de tiempo.
 */
export const esquemaMoverPostulante = z.object({
  a: z.enum(["en_revision", "entrevista", "contratado", "descartado"], {
    error: "No reconocemos ese cambio",
  }),
  nota: z
    .string()
    .trim()
    .max(500, { error: "El mensaje puede tener hasta 500 caracteres" })
    .transform((v) => (v ? v : null))
    .nullable()
    .default(null),
});

export type DatosMoverPostulante = z.output<typeof esquemaMoverPostulante>;

// ---------------------------------------------------------------------------------------------
// Fase 3 · Postulantes (RF-41 a RF-45, RF-115). La base valida permisos y transiciones; aquí solo
// se da forma a lo que escribe la empresa, con mensajes claros.
// ---------------------------------------------------------------------------------------------

/** Motivos de descarte internos y opcionales, de lista cerrada (EMPRESA-CIERRE 6.4). Sin texto libre. */
export const MOTIVOS_DESCARTE = [
  "no_cumple_requisito",
  "experiencia_insuficiente",
  "horario",
  "sueldo_fuera_de_rango",
  "distancia",
  "no_respondio",
  "no_se_presento",
  "ya_no_le_interesa",
  "vacante_cubierta",
  "otro",
] as const;
export type MotivoDescarte = (typeof MOTIVOS_DESCARTE)[number];

/** Descartar a un postulante (RF-42): pasa a "descartado" y guarda el motivo interno (opcional). */
export const esquemaDescartar = z.object({
  motivo: z.enum(MOTIVOS_DESCARTE).optional(),
  nota: z
    .string()
    .trim()
    .max(500, { error: "El mensaje puede tener hasta 500 caracteres" })
    .transform((v) => (v ? v : null))
    .nullable()
    .default(null),
});
export type DatosDescartar = z.output<typeof esquemaDescartar>;

/** Una nota interna del equipo sobre el proceso (RF-41, EMPRESA-CIERRE 4.4). El candidato no la ve. */
export const esquemaNotaInterna = z.object({
  texto: z
    .string()
    .trim()
    .min(1, { error: "Escribe la nota" })
    .max(1000, { error: "La nota puede tener hasta 1000 caracteres" }),
});
export type DatosNotaInterna = z.output<typeof esquemaNotaInterna>;

/** Un mensaje del hilo de la postulación (RF-115). */
export const esquemaEnviarMensaje = z.object({
  texto: z
    .string()
    .trim()
    .min(1, { error: "Escribe un mensaje" })
    .max(2000, { error: "El mensaje puede tener hasta 2000 caracteres" }),
});
export type DatosEnviarMensaje = z.output<typeof esquemaEnviarMensaje>;

export const MODALIDADES_ENTREVISTA = ["presencial", "llamada", "videollamada"] as const;
export type ModalidadEntrevista = (typeof MODALIDADES_ENTREVISTA)[number];

const UNA_HORA = 60 * 60 * 1000;

/**
 * Una fecha y hora que el formulario manda como `datetime-local` ("2026-01-15T10:00"), sin zona.
 * Se interpreta en la hora del centro de México (UTC-6, sin horario de verano desde 2023), que es
 * donde opera InariMex. Así el servidor (en UTC) no la corre 6 horas.
 */
const fechaHoraMexico = z
  .string({ error: "Elige la fecha y la hora" })
  .trim()
  .min(1, { error: "Elige la fecha y la hora" })
  .transform((s, ctx) => {
    const texto = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s) ? `${s}:00-06:00` : s;
    const fecha = new Date(texto);
    if (Number.isNaN(fecha.getTime())) {
      ctx.addIssue({ code: "custom", error: "Elige una fecha y una hora válidas" });
      return z.NEVER;
    }
    return fecha;
  });

/** Agendar una entrevista (RF-43). La base revisa el domicilio verificado y el enlace de video. */
export const esquemaAgendarEntrevista = z
  .object({
    modalidad: z.enum(MODALIDADES_ENTREVISTA, { error: "Elige cómo será la entrevista" }),
    iniciaEn: fechaHoraMexico,
    duracionMin: z.coerce
      .number()
      .int()
      .min(10, { error: "Mínimo 10 minutos" })
      .max(240, { error: "Máximo 4 horas" })
      .default(30),
    sucursalId: esquemaIdSucursal.optional(),
    enlace: z
      .string()
      .trim()
      .max(500, { error: "El enlace es muy largo" })
      .optional()
      .transform((v) => (v ? v : undefined)),
    quienRecibe: z
      .string()
      .trim()
      .max(120)
      .optional()
      .transform((v) => (v ? v : undefined)),
    indicaciones: z
      .string()
      .trim()
      .max(500)
      .optional()
      .transform((v) => (v ? v : undefined)),
  })
  .refine((d) => d.iniciaEn.getTime() > Date.now() + UNA_HORA, {
    error: "Elige una hora al menos una hora adelante",
    path: ["iniciaEn"],
  })
  .refine((d) => d.iniciaEn.getTime() < Date.now() + 90 * 24 * UNA_HORA, {
    error: "La entrevista tiene que ser dentro de los próximos 90 días",
    path: ["iniciaEn"],
  })
  .refine((d) => d.modalidad !== "videollamada" || Boolean(d.enlace), {
    error: "Pega el enlace de la videollamada (Google Meet, Zoom o Teams)",
    path: ["enlace"],
  });
export type DatosAgendarEntrevista = z.output<typeof esquemaAgendarEntrevista>;

/** Reprogramar una entrevista (RF-43): solo cambia la fecha y la hora. */
export const esquemaReprogramarEntrevista = z
  .object({ iniciaEn: fechaHoraMexico })
  .refine((d) => d.iniciaEn.getTime() > Date.now() + UNA_HORA, {
    error: "Elige una hora al menos una hora adelante",
    path: ["iniciaEn"],
  });
export type DatosReprogramarEntrevista = z.output<typeof esquemaReprogramarEntrevista>;

/** Cómo terminó una entrevista, del lado de la empresa (RF-43). */
export const esquemaTerminarEntrevista = z.object({
  estado: z.enum(["cancelada", "realizada", "no_se_presento"], {
    error: "No reconocemos esa acción",
  }),
});
export type DatosTerminarEntrevista = z.output<typeof esquemaTerminarEntrevista>;

/** Id de una postulación en la URL. */
export const esquemaIdPostulacion = z.uuid({ error: "No encontramos esa postulación" });
/** Id de una entrevista. */
export const esquemaIdEntrevista = z.uuid({ error: "No encontramos esa entrevista" });

// --- Headhunting (RF-70, RF-72) ---

/** Solicitud de headhunting: la empresa pide y Luis arma una terna. */
export const esquemaHeadhunting = z
  .object({
    sucursalId: esquemaIdSucursal,
    puesto: z
      .string()
      .trim()
      .min(3, { error: "Escribe el puesto" })
      .max(120, { error: "El puesto es muy largo" }),
    sector: z.enum(SECTORES, { error: "Elige el sector" }),
    plazas: z.coerce
      .number()
      .int()
      .min(1, { error: "Al menos una plaza" })
      .max(50, { error: "Hasta 50 plazas" })
      .default(1),
    sueldoMin: z.coerce.number().int().min(1000).max(1000000).optional(),
    sueldoMax: z.coerce.number().int().min(1000).max(1000000).optional(),
    detalles: z
      .string()
      .trim()
      .min(10, { error: "Cuéntanos un poco más (al menos 10 caracteres)" })
      .max(2000, { error: "Hasta 2000 caracteres" }),
  })
  .refine((d) => d.sueldoMin == null || d.sueldoMax == null || d.sueldoMin <= d.sueldoMax, {
    error: "El sueldo mínimo no puede ser mayor que el máximo",
    path: ["sueldoMax"],
  });
export type DatosHeadhunting = z.output<typeof esquemaHeadhunting>;

/** La empresa contesta a un perfil de la terna. */
export const esquemaResponderTerna = z.object({
  solicitudId: z.uuid({ error: "No encontramos esa solicitud" }),
  posicion: z.coerce.number().int().min(1).max(3),
  respuesta: z.enum(["interesa", "no_interesa"], { error: "No reconocemos esa respuesta" }),
});
export type DatosResponderTerna = z.output<typeof esquemaResponderTerna>;

// ---------------------------------------------------------------------------------------------
// Fase 4 · Factura (EMPRESA-CIERRE 5.3). La empresa solo elige el uso de CFDI una vez; la solicitud
// se crea sola al pagar y Luis sube el PDF y el XML. Catálogo corto del SAT (configurable con Luis).
// ---------------------------------------------------------------------------------------------
export const USOS_CFDI = [
  { clave: "G03", texto: "Gastos en general" },
  { clave: "G01", texto: "Adquisición de mercancías" },
  { clave: "P01", texto: "Por definir" },
  { clave: "S01", texto: "Sin efectos fiscales" },
] as const;
export const CLAVES_USO_CFDI = ["G01", "G03", "P01", "S01"] as const;
export type UsoCfdi = (typeof CLAVES_USO_CFDI)[number];

/** La empresa elige el uso de CFDI de su RFC verificado. */
export const esquemaUsoCfdi = z.object({
  rfcId: z.uuid({ error: "No encontramos tu RFC" }),
  uso: z.enum(CLAVES_USO_CFDI, { error: "Elige el uso de CFDI" }),
});
export type DatosUsoCfdi = z.output<typeof esquemaUsoCfdi>;

/** La empresa responde con evidencia a un reporte que la pausó (EMPRESA-CIERRE 3.3). */
export const esquemaResponderReporte = z.object({
  reporteId: z.uuid({ error: "No encontramos ese reporte" }),
  texto: z
    .string()
    .trim()
    .min(1, { error: "Escribe tu respuesta" })
    .max(2000, { error: "La respuesta puede tener hasta 2000 caracteres" }),
});
export type DatosResponderReporte = z.output<typeof esquemaResponderReporte>;

export type DatosPerfilEmpresa = z.output<typeof esquemaPerfilEmpresa>;
export type DatosFiscales = z.output<typeof esquemaDatosFiscales>;
export type DatosContactoEquipo = z.output<typeof esquemaContactoEquipo>;
export type DatosInvitar = z.output<typeof esquemaInvitar>;
export type DatosAsignar = z.output<typeof esquemaAsignar>;
export type DatosDomicilio = z.output<typeof esquemaDomicilio>;
export type DatosSucursal = z.output<typeof esquemaSucursal>;
export type DatosVacantePuesto = z.output<typeof esquemaVacantePuesto>;
export type DatosVacanteCondiciones = z.output<typeof esquemaVacanteCondiciones>;
export type DatosVacanteRequisitos = z.output<typeof esquemaVacanteRequisitos>;
export type AccionVacante = z.output<typeof esquemaAccionVacante>["accion"];
