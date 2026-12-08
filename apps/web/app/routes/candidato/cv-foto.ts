import { data } from "react-router";
import { servicioDeFoto, TAMANO_MAXIMO_FOTO } from "../../../server/dominios/candidato";
import { aRespuesta, EntradaInvalida, verificarOrigen } from "../../../server/nucleo";
import type { Route } from "./+types/cv-foto";
import { cvDelCandidato, entrarComoCandidato, errorConEncabezados } from "./acceso.server";

// RF-11 · foto del CV. GET sirve la foto del propio candidato (el navegador nunca la pide a
// Supabase); POST la guarda o la quita. Siempre la del candidato de la sesión: no recibe ids.

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  try {
    const { usuario, sesion, encabezados } = await entrarComoCandidato(request, env);
    const cv = await cvDelCandidato(request, env, { usuario, sesion, encabezados });
    const foto = await servicioDeFoto(sesion, env).leer(cv.fotoRuta);
    encabezados.set("Content-Type", foto.tipoMime === "image/jpeg" ? "image/jpeg" : "image/webp");
    encabezados.set("X-Content-Type-Options", "nosniff");
    encabezados.set("Content-Disposition", "inline");
    return new Response(foto.bytes, { headers: encabezados });
  } catch (error) {
    if (error instanceof Response) throw error;
    return aRespuesta(error);
  }
}

export async function action({ request, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoCandidato(request, env);
    encabezados = acceso.encabezados;

    // Corta antes de leer el cuerpo si anuncia ser demasiado grande (margen para el formulario).
    const largo = Number(request.headers.get("Content-Length") ?? "0");
    if (largo > TAMANO_MAXIMO_FOTO + 64 * 1024) {
      throw new EntradaInvalida({ foto: "La foto pesa demasiado. Prueba con otra." });
    }

    const formulario = await request.formData();
    const servicio = servicioDeFoto(acceso.sesion, env);
    if (formulario.get("intencion") === "quitar") {
      await servicio.quitar(acceso.usuario.id);
      return data({ ok: true as const }, { headers: encabezados });
    }

    const archivo = formulario.get("foto");
    if (!(archivo instanceof Blob)) throw new EntradaInvalida({ foto: "Elige una foto." });
    if (archivo.size > TAMANO_MAXIMO_FOTO) {
      throw new EntradaInvalida({ foto: "La foto pesa demasiado. Prueba con otra." });
    }
    await servicio.guardar(acceso.usuario.id, new Uint8Array(await archivo.arrayBuffer()));
    return data({ ok: true as const }, { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}
