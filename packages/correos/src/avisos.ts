import { z } from "zod";

/** Lo que dice un correo. El HTML y el texto plano salen de aquí, así nunca dicen cosas distintas. */
export type Contenido = {
  asunto: string;
  titulo: string;
  parrafos: string[];
  /** Un renglón por cosa (por ejemplo, cada vacante). */
  lista?: string[];
  /** Texto que escribió una persona (por ejemplo, el motivo). Va aparte para que se note. */
  cita?: { etiqueta: string; texto: string };
  boton: { texto: string; ruta: string };
  /** Por qué le llegó. */
  pie: string;
};

const nombre = z.string().trim().min(1);
const PIE_CUENTA = "Te escribimos porque administras la cuenta de esta empresa en InariMex.";

const verificacion = z
  .object({
    empresa: nombre,
    que: z.enum(["empresa", "sucursal", "rfc"]),
    sucursal: nombre.nullable(),
    resultado: z.enum(["aprobada", "correccion_pedida", "rechazada"]),
    motivo: nombre.nullable(),
  })
  .transform((d): Contenido => {
    const cosa = {
      empresa: d.empresa,
      sucursal: d.sucursal ? `la sucursal ${d.sucursal}` : "tu sucursal",
      rfc: "tu nuevo RFC",
    }[d.que];
    const cita = d.motivo ? { etiqueta: "Motivo", texto: d.motivo } : undefined;
    if (d.resultado === "aprobada") {
      return {
        asunto: `Aprobamos ${cosa}`,
        titulo: "¡Listo! Ya quedó aprobado",
        parrafos: [
          `Revisamos los datos y aprobamos ${cosa}.`,
          d.que === "empresa"
            ? "Entra a tu cuenta para seguir con tus vacantes."
            : "Ya aparece aprobado en tu cuenta.",
        ],
        boton: { texto: "Entrar a mi cuenta", ruta: "/empresa" },
        pie: PIE_CUENTA,
      };
    }
    if (d.resultado === "correccion_pedida") {
      return {
        asunto: `Falta un dato para aprobar ${cosa}`,
        titulo: "Falta corregir un dato",
        parrafos: [`Revisamos ${cosa} y necesitamos que corrijas algo para poder aprobarla.`],
        cita,
        boton: { texto: "Corregir mis datos", ruta: "/empresa/verificacion" },
        pie: PIE_CUENTA,
      };
    }
    return {
      asunto: `No pudimos aprobar ${cosa}`,
      titulo: "No pudimos aprobar la solicitud",
      parrafos: [`Revisamos ${cosa} y por ahora no podemos aprobar la solicitud.`],
      cita,
      boton: { texto: "Ver los detalles", ruta: "/empresa/verificacion" },
      pie: PIE_CUENTA,
    };
  });

const ROLES = {
  dueno: "dueño de la cuenta",
  encargado: "encargado de sucursal",
  reclutador: "reclutador",
};

const invitacion = z
  .object({
    empresa: nombre,
    sucursal: nombre.nullable(),
    rol: z.enum(["dueno", "encargado", "reclutador"]),
  })
  .transform(
    (d): Contenido => ({
      asunto: `${d.empresa} te invita a su equipo en InariMex`,
      titulo: `Te invitaron al equipo de ${d.empresa}`,
      parrafos: [
        `Te invitaron con el rol de ${ROLES[d.rol]}${d.sucursal ? ` en ${d.sucursal}` : ""}.`,
        'Crea tu cuenta con este mismo correo y elige "Busco personal": ahí verás la invitación. Si ya tienes cuenta, solo entra. Vence en 7 días.',
      ],
      boton: { texto: "Ver la invitación", ruta: "/registro" },
      pie: "Si no conoces a esta empresa, ignora este correo: no pasa nada si no aceptas.",
    }),
  );

const acceso = z.object({ empresa: nombre, persona: nombre, recordatorio: z.boolean() }).transform(
  (d): Contenido => ({
    asunto: d.recordatorio
      ? `${d.persona} sigue esperando tu respuesta`
      : `${d.persona} pide entrar a ${d.empresa}`,
    titulo: d.recordatorio ? "Tienes una solicitud sin responder" : "Alguien pide acceso",
    parrafos: [
      `${d.persona} pidió entrar al equipo de ${d.empresa} en InariMex.`,
      "Acéptalo solo si sabes quién es. Mientras no respondas, no puede ver nada de tu empresa.",
    ],
    boton: { texto: "Revisar la solicitud", ruta: "/empresa/equipo" },
    pie: PIE_CUENTA,
  }),
);

const RENGLONES = 10;

/** Los primeros renglones y cuántos faltan, para que el correo no crezca sin fin. */
function enLista<T>(cosas: T[], renglon: (cosa: T) => string): string[] {
  const sobran = cosas.length - RENGLONES;
  const primeros = cosas.slice(0, RENGLONES).map(renglon);
  return sobran > 0 ? [...primeros, `Y ${sobran} más`] : primeros;
}

/** Con una sola vacante, el botón lleva directo a ella. */
const botonDeVacantes = (vacantes: { id: string }[]) =>
  vacantes.length === 1 && vacantes[0]
    ? { texto: "Ver mi vacante", ruta: `/empresa/vacantes/${vacantes[0].id}` }
    : { texto: "Ver mis vacantes", ruta: "/empresa" };

const enDias = (dias: number) =>
  dias === 0 ? "vence hoy" : dias === 1 ? "vence mañana" : `vence en ${dias} días`;

const PIE_VACANTES = "Te escribimos porque manejas estas vacantes en InariMex.";

const porVencer = z
  .object({
    vacantes: z
      .array(z.object({ id: z.uuid(), titulo: nombre, dias: z.number().int().min(0) }))
      .min(1),
  })
  .transform(({ vacantes }): Contenido => {
    const [unica] = vacantes;
    const una = vacantes.length === 1 && unica;
    return {
      asunto: una
        ? `Tu vacante ${una.titulo} ${enDias(una.dias)}`
        : `${vacantes.length} vacantes están por vencer`,
      titulo: una ? `Tu vacante ${enDias(una.dias)}` : "Tienes vacantes por vencer",
      parrafos: [
        "Al vencer, los candidatos dejan de verla y ya no recibe postulaciones. Las que ya llegaron siguen en tu cuenta.",
      ],
      lista: enLista(vacantes, (v) => `${v.titulo}: ${enDias(v.dias)}`),
      boton: botonDeVacantes(vacantes),
      pie: PIE_VACANTES,
    };
  });

const postulaciones = (n: number) =>
  n === 1 ? "1 postulación sin abrir" : `${n} postulaciones sin abrir`;

const sinAtender = z
  .object({
    vacantes: z
      .array(
        z.object({
          id: z.uuid(),
          titulo: nombre,
          sin_abrir: z.number().int().positive(),
          pausada: z.boolean(),
        }),
      )
      .min(1),
  })
  .transform(({ vacantes }): Contenido => {
    const pausadas = vacantes.filter((v) => v.pausada).length;
    const hayPausadas = pausadas > 0;
    return {
      asunto: hayPausadas
        ? pausadas === 1
          ? "Pausamos una vacante sin atender"
          : `Pausamos ${pausadas} vacantes sin atender`
        : "Hay personas esperando tu respuesta",
      titulo: hayPausadas ? "Pausamos vacantes con personas esperando" : "Hay personas esperando",
      parrafos: [
        ...(hayPausadas
          ? [
              "Las pausadas ya no reciben postulaciones. Entra a la vacante y reactívala cuando quieras; el resto de tu cuenta sigue igual.",
            ]
          : [
              "Abre al menos una para que la vacante siga activa. Si nadie las revisa, podemos pausarla.",
            ]),
      ],
      lista: enLista(
        vacantes,
        (v) => `${v.titulo}: ${postulaciones(v.sin_abrir)}${v.pausada ? " (pausada)" : ""}`,
      ),
      boton: botonDeVacantes(vacantes),
      pie: PIE_VACANTES,
    };
  });

/** Cada tipo que acepta `correo_outbox.tipo`. Para agregar uno: aquí y en una migración. */
export const AVISOS = {
  verificacion_resuelta: verificacion,
  invitacion_equipo: invitacion,
  acceso_solicitado: acceso,
  vacantes_por_vencer: porVencer,
  vacantes_sin_atender: sinAtender,
};
