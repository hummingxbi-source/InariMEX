import { redirect } from "react-router";
import { z } from "zod";
import { NoEncontrado, verificarOrigen } from "../../../server/nucleo";
import type { Route } from "./+types/invitacion-rechazar";
import {
  entrarComoCandidato,
  errorConEncabezados,
  invitacionesDelCandidato,
} from "./acceso.server";

// RF-116 · "No me interesa" en una invitación. No pide motivo ni confirmación: si cambia de opinión,
// todavía puede postularse mientras la vacante siga abierta. Siempre regresa a "Mis postulaciones".

const idValido = z.uuid();

export async function action({ request, params, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoCandidato(request, env);
    encabezados = acceso.encabezados;
    const id = idValido.safeParse(params.id);
    if (!id.success) throw new NoEncontrado();
    const resultado = await invitacionesDelCandidato(env, acceso)
      .rechazar(id.data)
      .then(() => "?invitacion=rechazada")
      // Ya la contestó en otra pestaña o no es suya: la lista se ve al día, sin decir más.
      .catch((error) => (error instanceof NoEncontrado ? "" : "?invitacion=error"));
    return redirect(`/candidato/postulaciones${resultado}`, { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}
