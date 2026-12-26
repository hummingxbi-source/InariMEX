import { esquemaFiltrosVacantes, esquemaRespuestasDescarte } from "@inarimex/esquemas";
import { data, redirect } from "react-router";
import type { ResultadoPostular } from "../../../server/dominios/candidato";
import {
  crearLimite,
  DemasiadasPeticiones,
  datosDeFormulario,
  validar,
} from "../../../server/nucleo";
import { textoDeEspera } from "../../features/postulaciones/Postulaciones";
import {
  buscarVacantesDelCandidato,
  type entrarComoCandidato,
  errorConEncabezados,
  postulacionesDelCandidato,
} from "./acceso.server";

/**
 * RF-33 · Enviar una postulación, ya con el origen y el permiso revisados por la ruta. La usan el
 * detalle (un solo botón) y la revisión, que manda `revision` y las respuestas. Si la empresa
 * pregunta algo y todavía no se contesta, lleva a la revisión.
 */
export async function enviarPostulacion(
  request: Request,
  env: Env,
  acceso: Awaited<ReturnType<typeof entrarComoCandidato>>,
  vacanteId: string,
) {
  const { encabezados } = acceso;
  // Un freno contra programas automáticos, no un tope de postulaciones (ADR-016, D-090).
  await crearLimite(env.LIMITE_POSTULAR, "postular")(acceso.usuario.id);
  const formulario = datosDeFormulario(await request.formData());
  const todos = esquemaFiltrosVacantes.parse({ sector: "todos" });
  const { cv, vacantes } = await buscarVacantesDelCandidato(request, env, acceso, todos);
  const v = vacantes.find((x) => x.id === vacanteId);
  const servicio = postulacionesDelCandidato(env, acceso);

  let resultado: ResultadoPostular = { tipo: "no_disponible" };
  if (v) {
    const preguntas = await servicio.preguntas(v.id);
    if (preguntas.length > 0 && !("revision" in formulario)) {
      resultado = { tipo: "faltan_respuestas" };
    } else {
      const esquema = esquemaRespuestasDescarte(preguntas.map((p) => p.id));
      resultado = await servicio.postular(cv, v, validar(esquema, formulario));
    }
  }

  if (resultado.tipo === "enviada") {
    return redirect(`/candidato/postulaciones/${resultado.id}?nueva=1`, { headers: encabezados });
  }
  if (resultado.tipo === "faltan_respuestas") {
    return redirect(`/candidato/vacantes/${vacanteId}/postularme`, { headers: encabezados });
  }
  return data(
    {
      rechazo: resultado.tipo,
      espera: resultado.tipo === "espera" ? textoDeEspera(resultado.desde) : null,
    },
    { status: 409, headers: encabezados },
  );
}

/** Como `errorConEncabezados`, y además explica el límite de envíos (429). */
export function errorAlPostular(error: unknown, encabezados: Headers | null) {
  if (error instanceof DemasiadasPeticiones && encabezados) {
    encabezados.set("Retry-After", String(error.reintentarEnSegundos));
    return data(
      { rechazo: "muy_seguido" as const, espera: null },
      { status: error.estado, headers: encabezados },
    );
  }
  return errorConEncabezados(error, encabezados);
}
