import { z } from "zod";

/**
 * Envío de correos (ADR-007). Local: Mailpit, la bandeja de prueba que trae Supabase
 * (http://127.0.0.1:55324); nada sale a internet. Staging y producción: Resend.
 */
export type Mensaje = {
  id: string;
  para: string;
  asunto: string;
  html: string;
  texto: string;
  adjuntos?: { nombre: string; tipo: string; contenido: string }[] | undefined;
  /** Página de baja. Con ella, Gmail y otros muestran su propio botón (RFC 8058). */
  urlBaja?: string | undefined;
};

export type Envio =
  | { ok: true; proveedorId: string }
  /** `definitivo`: repetirlo daría lo mismo. `error` es un código, nunca datos de la persona. */
  | { ok: false; error: string; definitivo: boolean };

export type Correo = { urlApp: string; enviar(mensaje: Mensaje): Promise<Envio> };

const REMITENTE = { nombre: "InariMex", correo: "avisos@inarimex.com" };
const ESPERA_MS = 10_000;

const esquema = z.discriminatedUnion("AMBIENTE", [
  z.object({
    AMBIENTE: z.literal("local"),
    URL_APP: z.url(),
    MAILPIT_URL: z.url().default("http://127.0.0.1:55324"),
  }),
  z.object({
    AMBIENTE: z.enum(["staging", "produccion"]),
    URL_APP: z.url({ protocol: /^https$/ }),
    RESEND_LLAVE: z.string().startsWith("re_"),
  }),
]);

/** En local solo sirve para las pruebas: nada de afuera llega a tu computadora. */
const SECRETO_LOCAL = `whsec_${btoa("solo-para-pruebas-en-local")}`;

/** Con qué se comprueba la firma de Resend, o `null` si falta el secreto en este ambiente. */
export function secretoDeRebotes(env: object): string | null {
  const { AMBIENTE, RESEND_WEBHOOK_SECRETO: secreto } = env as Record<string, unknown>;
  if (AMBIENTE === "local") return SECRETO_LOCAL;
  return (
    z
      .string()
      .regex(/^whsec_[A-Za-z0-9+/]{16,}={0,2}$/)
      .safeParse(secreto).data ?? null
  );
}

/** `null` si este ambiente todavía no puede mandar correos: se quedan en la cola. */
export function crearCorreo(env: object, pedir: typeof fetch = fetch): Correo | null {
  const leido = esquema.safeParse(env);
  if (!leido.success) return null;
  const c = leido.data;
  return {
    urlApp: c.URL_APP,
    enviar: (m) =>
      c.AMBIENTE === "local"
        ? mandar(
            pedir,
            `${c.MAILPIT_URL}/api/v1/send`,
            {},
            {
              From: { Name: REMITENTE.nombre, Email: REMITENTE.correo },
              To: [{ Email: m.para }],
              Subject: m.asunto,
              HTML: m.html,
              Text: m.texto,
              Headers: encabezadosDeBaja(m.urlBaja),
              Attachments: m.adjuntos?.map((a) => ({
                Filename: a.nombre,
                ContentType: a.tipo,
                Content: enBase64(a.contenido),
              })),
            },
          )
        : mandar(
            pedir,
            "https://api.resend.com/emails",
            // Si un intento sí salió pero no nos enteramos, Resend no lo repite.
            { authorization: `Bearer ${c.RESEND_LLAVE}`, "idempotency-key": m.id },
            {
              from: `${REMITENTE.nombre} <${REMITENTE.correo}>`,
              to: [m.para],
              subject: m.asunto,
              html: m.html,
              text: m.texto,
              headers: encabezadosDeBaja(m.urlBaja),
              attachments: m.adjuntos?.map((a) => ({
                filename: a.nombre,
                content_type: a.tipo,
                content: enBase64(a.contenido),
              })),
            },
          ),
  };
}

const enBase64 = (texto: string) => btoa(String.fromCharCode(...new TextEncoder().encode(texto)));

const encabezadosDeBaja = (url: string | undefined) =>
  url && {
    "List-Unsubscribe": `<${url}>`,
    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  };

async function mandar(
  pedir: typeof fetch,
  url: string,
  encabezados: Record<string, string>,
  cuerpo: object,
): Promise<Envio> {
  try {
    const respuesta = await pedir(url, {
      method: "POST",
      headers: { "content-type": "application/json", ...encabezados },
      body: JSON.stringify(cuerpo),
      signal: AbortSignal.timeout(ESPERA_MS),
    });
    const datos = (await respuesta.json().catch(() => null)) as Record<string, unknown> | null;
    if (respuesta.ok) return { ok: true, proveedorId: String(datos?.id ?? datos?.ID ?? "") };
    const nombre = typeof datos?.name === "string" ? datos.name : "";
    return {
      ok: false,
      error: `http_${respuesta.status}${/^[a-z_]{1,60}$/.test(nombre) ? `_${nombre}` : ""}`,
      // Lo demás (límites, llave vencida, dominio sin verificar, caídas) se puede arreglar a tiempo.
      definitivo:
        respuesta.status === 400 ||
        respuesta.status === 422 ||
        nombre === "invalid_idempotent_request",
    };
  } catch (error) {
    const tardo = error instanceof Error && error.name === "TimeoutError";
    return { ok: false, error: tardo ? "tiempo_agotado" : "sin_conexion", definitivo: false };
  }
}
