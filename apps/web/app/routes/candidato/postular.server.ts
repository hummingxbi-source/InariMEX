import {
  esquemaFiltrosVacantes,
  esquemaIdVideo,
  esquemaRespuestasDescarte,
} from "@inarimex/esquemas";
import { data, redirect } from "react-router";
import type { ResultadoPostular } from "../../../server/dominios/candidato";
import {
  crearLimite,
  DemasiadasPeticiones,
  datosDeFormulario,
  PERMISOS_POR_DEFECTO,
  validar,
} from "../../../server/nucleo";
import { textoDeEspera } from "../../features/postulaciones/Postulaciones";
import {
  buscarVacantesDelCandidato,
  type entrarComoCandidato,
  errorConEncabezados,
  postulacionesDelCandidato,
} from "./acceso.server";

/** Permissions-Policy de la pantalla que graba el video: cámara y micrófono solo para nuestro sitio. */
export const CON_CAMARA = PERMISOS_POR_DEFECTO.replace("camera=()", "camera=(self)").replace(
  "microphone=()",
  "microphone=(self)",
);

/**
 * RF-33 · Enviar una postulación, ya con el origen y el permiso revisados por la ruta. La usan el
 * detalle (un solo botón) y la revisión, que manda `revision`, las respuestas y el video. Si la
 * empresa pide algo de eso y todavía no va, lleva a la revisión.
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
    const pideAlgo = preguntas.length > 0 || (v.pideVideo && servicio.hayVideo);
    if (pideAlgo && !("revision" in formulario)) {
      resultado = { tipo: "faltan_respuestas" };
    } else {
      const esquema = esquemaRespuestasDescarte(preguntas.map((p) => p.id));
      const video = esquemaIdVideo.safeParse(formulario.video);
      resultado = await servicio.postular(
        cv,
        v,
        validar(esquema, formulario),
        video.success ? video.data : null,
      );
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
