import { Boton, clasesBoton, Tarjeta } from "@inarimex/ui";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { z } from "zod";
import { rutaDeCompra } from "../../../server/dominios/candidato";
import { datosDeFormulario, NoEncontrado, validar, verificarOrigen } from "../../../server/nucleo";
import { nombreDeCompra, precio } from "../../features/cv/descarga-textos";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import type { Route } from "./+types/cv-pago-de-prueba";
import {
  descargaDelCandidato,
  encabezadosPrivados,
  entrarComoCandidato,
  errorConEncabezados,
} from "./acceso.server";
import { compraParaTi, idDeCompra } from "./compra-cv.server";

// Solo en local: hace de la página de la pasarela, que todavía no existe (D-186). En staging y
// producción contesta 404. Se borra cuando C conecte la pasarela en modo de prueba.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Pago de prueba · InariMex" }];
}

export const headers = encabezadosPrivados;

const esquema = z.object({ resultado: z.enum(["pagada", "rechazada"]) });

export async function loader({ request, context, params }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoCandidato(request, env);
  try {
    const compra = await descargaDelCandidato(env, acceso).pagoDePrueba(idDeCompra(params));
    return data({ compra: compraParaTi(compra) }, { headers: acceso.encabezados });
  } catch (error) {
    if (error instanceof NoEncontrado)
      throw data(null, { status: 404, headers: acceso.encabezados });
    throw error;
  }
}

export async function action({ request, context, params }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoCandidato(request, env);
    encabezados = acceso.encabezados;
    const id = idDeCompra(params);
    const { resultado } = validar(esquema, datosDeFormulario(await request.formData()));
    await descargaDelCandidato(env, acceso).simularPago(id, resultado);
    return redirect(rutaDeCompra(id), { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export default function PagoDePrueba({ loaderData }: Route.ComponentProps) {
  const { compra } = loaderData;
  const enviando = useNavigation().state !== "idle";
  return (
    <MarcoCandidato>
      <h1 className="text-2xl font-semibold text-navy">Pago de prueba</h1>
      <p className="text-ink-soft">
        Esta página solo existe en tu computadora y no cobra nada. Hace de la página de la pasarela:
        elige qué contestaría.
      </p>
      <Tarjeta className="flex items-baseline justify-between gap-4">
        <span className="text-navy">{nombreDeCompra(compra.diseno)}</span>
        <span className="text-xl font-semibold text-navy tabular-nums">
          {precio(compra.centavos)}
        </span>
      </Tarjeta>
      <Form method="post" className="flex flex-col gap-3">
        <Boton type="submit" name="resultado" value="pagada" anchoCompleto disabled={enviando}>
          El pago pasó
        </Boton>
        <Boton
          type="submit"
          name="resultado"
          value="rechazada"
          variante="contorno"
          anchoCompleto
          disabled={enviando}
        >
          La tarjeta no pasó
        </Boton>
        <Link to={`/candidato/cv/compras/${compra.id}`} className={clasesBoton("contorno", true)}>
          Pagar en tienda: queda en proceso
        </Link>
      </Form>
    </MarcoCandidato>
  );
}
