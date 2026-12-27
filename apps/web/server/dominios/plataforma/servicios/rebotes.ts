import { z } from "zod";
import type { RepositorioCorreos } from "../repositorios/correo-outbox";

const comun = { email_id: z.string().min(1).max(100), to: z.array(z.email()).min(1) };
const esquema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("email.bounced"),
    data: z.object({ ...comun, bounce: z.object({ type: z.string() }) }),
  }),
  z.object({ type: z.literal("email.complained"), data: z.object(comun) }),
  // Resend tampoco le escribe: ya había rebotado o se había quejado antes.
  z.object({ type: z.literal("email.suppressed"), data: z.object(comun) }),
]);

/**
 * Lo que Resend avisa de un correo que ya salió. Solo cuentan los rebotes definitivos: un buzón lleno
 * se arregla solo. Devuelve qué pasó, para el registro.
 */
export async function anotarRebote(
  repositorio: Pick<RepositorioCorreos, "rebotado">,
  evento: unknown,
): Promise<"rebote" | "queja" | null> {
  const leido = esquema.safeParse(evento);
  if (!leido.success) return null;
  const { type, data } = leido.data;
  if (type === "email.bounced" && data.bounce.type !== "Permanent") return null;
  const motivo = type === "email.complained" ? "queja" : "rebote";
  // Cada aviso nuestro va a una sola persona.
  await repositorio.rebotado(data.email_id, data.to[0] ?? "", motivo);
  return motivo;
}
