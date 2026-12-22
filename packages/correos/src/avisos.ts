import { z } from "zod";

/** Lo que dice un correo. El HTML y el texto plano salen de aquí, así nunca dicen cosas distintas. */
export type Contenido = {
  asunto: string;
  titulo: string;
  parrafos: string[];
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

/** Cada tipo que acepta `correo_outbox.tipo`. Para agregar uno: aquí y en una migración. */
export const AVISOS = {
  verificacion_resuelta: verificacion,
  invitacion_equipo: invitacion,
  acceso_solicitado: acceso,
};
