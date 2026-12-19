import { esquemaGuardarVacante } from "@inarimex/esquemas";
import { data } from "react-router";
import { datosDeFormulario, NoEncontrado, validar, verificarOrigen } from "../../../server/nucleo";
import type { Route } from "./+types/vacante-guardar";
import { entrarComoCandidato, errorConEncabezados, guardadasDelCandidato } from "./acceso.server";

// RF-37 · Guardar o quitar una vacante (solo action, la llama el corazón con fetcher).

export async function action({ request, params, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoCandidato(request, env);
    encabezados = acceso.encabezados;
    const { vacanteId, intento } = validar(esquemaGuardarVacante, {
      ...datosDeFormulario(await request.formData()),
      vacanteId: params.id,
    });
    const repo = guardadasDelCandidato(env, acceso);
    if (intento === "quitar") {
      await repo.quitar(vacanteId);
      return data({ guardada: false }, { headers: encabezados });
    }
    if (!(await repo.guardar(vacanteId))) throw new NoEncontrado();
    return data({ guardada: true }, { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}
