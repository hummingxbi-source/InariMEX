import { Aviso, Boton, Tarjeta } from "@inarimex/ui";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import {
  aDatosPlantilla,
  calcularProgreso,
  rutaDeCompra,
} from "../../../server/dominios/candidato";
import { crearLimite, verificarOrigen } from "../../../server/nucleo";
import { nombreDeCompra, precio } from "../../features/cv/descarga-textos";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import type { Route } from "./+types/cv-pdf";
import {
  cvDelCandidato,
  descargaDelCandidato,
  encabezadosPrivados,
  entrarComoCandidato,
  errorConEncabezados,
} from "./acceso.server";
import { precioVisto } from "./compra-cv.server";

// RF-13 · Lo que va a comprar, antes de pagar: qué CV, cuánto y por cuánto tiempo (RN-02).

export function meta(_: Route.MetaArgs) {
  return [{ title: "Descargar mi CV · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoCandidato(request, env);
  const { encabezados } = acceso;
  const cv = await cvDelCandidato(request, env, acceso);
  const progreso = calcularProgreso(cv);
  if (!progreso.completo)
    throw redirect(`/candidato/cv/${progreso.siguiente}`, { headers: encabezados });
  const estado = await descargaDelCandidato(env, acceso).estado(cv);
  // Apagada, ya pagada o en proceso: aquí no hay nada que cobrar.
  if (estado.tipo === "apagada") throw redirect("/candidato/cv", { headers: encabezados });
  if (estado.tipo !== "por_pagar")
    throw redirect(rutaDeCompra(estado.compraId), { headers: encabezados });
  return data(
    { centavos: estado.centavos, dias: estado.dias, diseno: cv.diseno },
    { headers: encabezados },
  );
}

const MENSAJES = {
  precio_cambio: "El precio cambió mientras veías esta pantalla. Revisa el total y vuelve a tocar.",
  demasiadas: "Hoy ya abriste muchas compras. Vuelve a intentar mañana.",
};

export async function action({ request, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoCandidato(request, env);
    encabezados = acceso.encabezados;
    await crearLimite(env.LIMITE_POSTULAR, "comprar-cv")(acceso.usuario.id);
    const centavos = precioVisto(await request.formData());
    const cv = await cvDelCandidato(request, env, acceso);
    const r = await descargaDelCandidato(env, acceso).comprar(cv, centavos);
    switch (r.tipo) {
      case "a_pagar":
        return redirect(r.url, { headers: encabezados });
      case "lista":
        return redirect(rutaDeCompra(r.compraId), { headers: encabezados });
      case "apagada":
      case "cv_incompleto":
        return redirect("/candidato/cv", { headers: encabezados });
      default:
        return data({ error: MENSAJES[r.tipo] }, { status: 409, headers: encabezados });
    }
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export default function DescargarMiCv({ loaderData, actionData }: Route.ComponentProps) {
  const { centavos, dias, diseno } = loaderData;
  const enviando = useNavigation().state === "submitting";
  const gratis = centavos === 0;
  return (
    <MarcoCandidato>
      <Link
        to="/candidato/cv"
        className="inline-flex min-h-11 items-center self-start text-sky-600 hover:underline"
      >
        ← Mi CV
      </Link>
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-navy sm:text-3xl">Descarga tu CV en PDF</h1>
        <p className="text-ink-soft">
          Sin la marca de agua, para imprimirlo o mandarlo por tu cuenta.
        </p>
      </header>

      <Tarjeta className="flex flex-col gap-4">
        <div className="flex items-baseline justify-between gap-4">
          <span className="text-navy">{nombreDeCompra(diseno)}</span>
          <span className="text-xl font-semibold text-navy tabular-nums">
            {gratis ? "Gratis" : precio(centavos)}
          </span>
        </div>
        <ul className="flex list-disc flex-col gap-2 pl-5 text-ink-soft">
          {gratis ? (
            <li>Te contrataron con InariMex: este va por nuestra cuenta.</li>
          ) : (
            <li>Es un solo pago, con IVA incluido.</li>
          )}
          <li>Lo descargas las veces que quieras durante {dias} días.</li>
          <li>Es tu CV como está hoy. Si después lo cambias, la versión nueva se paga aparte.</li>
        </ul>
      </Tarjeta>

      <Form method="post" className="flex flex-col gap-3">
        {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}
        <input type="hidden" name="centavos" value={centavos} />
        <Boton type="submit" anchoCompleto cargando={enviando}>
          {gratis ? "Obtener mi PDF" : `Pagar ${precio(centavos)}`}
        </Boton>
        <p className="text-sm text-ink-soft">
          Postularte sigue siendo gratis: las empresas ven tu CV en InariMex, sin el PDF.
        </p>
      </Form>
    </MarcoCandidato>
  );
}
