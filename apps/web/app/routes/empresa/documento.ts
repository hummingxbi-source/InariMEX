import type { DocumentoDeVerificacion } from "../../../server/dominios/empresa";
import { servicioDeVerificacion } from "../../../server/dominios/empresa";
import { EntradaInvalida, verificarOrigen } from "../../../server/nucleo";
import type { Route } from "./+types/documento";
import { entrarComoEmpresa, errorConEncabezados } from "./acceso.server";
import { archivoDe, formularioConArchivos } from "./documentos.server";

// RF-95, RF-96 · Sube o quita un documento en cuanto se elige (SubirDocumento.tsx). Responde JSON. No
// recibe ids ni rutas: siempre es el de la empresa de la sesión.

const DOCUMENTOS: readonly string[] = ["constancia", "frente", "reverso"];

export async function action({ request, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoEmpresa(request, env);
    encabezados = acceso.encabezados;
    const formulario = await formularioConArchivos(request, 1);
    const documento = formulario.get("documento");
    if (typeof documento !== "string" || !DOCUMENTOS.includes(documento)) {
      throw new EntradaInvalida({ formulario: "No reconocemos ese documento" });
    }
    const cual = documento as DocumentoDeVerificacion;
    const servicio = servicioDeVerificacion(acceso.sesion, env);
    if (formulario.get("accion") === "quitar") {
      await servicio.quitarDocumento(acceso.usuario.id, cual);
      return Response.json({ ok: true }, { headers: encabezados });
    }
    const bytes = await archivoDe(formulario, "archivo");
    if (!bytes) throw new EntradaInvalida({ archivo: "Elige un archivo" });
    // Si es la constancia y se pudo leer, sus datos llenan el formulario (D-075).
    const { datos } = await servicio.subirDocumento(acceso.usuario.id, cual, bytes);
    return Response.json({ ok: true, datos }, { headers: encabezados });
  } catch (error) {
    const r = errorConEncabezados(error, encabezados);
    const mensaje = Object.values(r.data.campos ?? {})[0] ?? r.data.error;
    return Response.json({ error: mensaje }, r.init ?? undefined);
  }
}
