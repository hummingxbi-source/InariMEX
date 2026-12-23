import { esquemaSegundoFactor } from "@inarimex/esquemas";
import { Aviso, Boton, Campo } from "@inarimex/ui";
import { data, Form, redirect, useFetcher, useNavigation } from "react-router";
import {
  destinoTrasEntrar,
  reglasPlataforma,
  servicioDeSegundoFactor,
} from "../../../server/dominios/plataforma";
import {
  cookieDeSesion,
  datosDeFormulario,
  leerEntorno,
  validar,
  verificarOrigen,
} from "../../../server/nucleo";
import { ClaveNueva } from "../../features/admin/ClaveNueva";
import { MarcoAcceso } from "../../features/auth/MarcoAcceso";
import type { Route } from "./+types/segundo-factor";
import {
  encabezadosPrivados,
  entrarComoAdmin,
  errorConEncabezados,
  errorDeCarga,
} from "./acceso.server";

// RF-05: segundo factor obligatorio para administradores. La primera vez se activa con un código
// QR; después solo se pide el código.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Confirma que eres tú · InariMex" }, { name: "robots", content: "noindex" }];
}

export const headers = encabezadosPrivados;

const destino = (request: Request) =>
  destinoTrasEntrar("admin", new URL(request.url).searchParams.get("siguiente"));

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoAdmin(request, env, reglasPlataforma.segundoFactor);
  if (acceso.usuario.aal === "aal2") {
    throw redirect(destino(request), { headers: acceso.encabezados });
  }
  try {
    const paso = await servicioDeSegundoFactor(acceso.sesion, env).paso();
    return data({ paso }, { headers: acceso.encabezados });
  } catch (error) {
    return errorDeCarga(error);
  }
}

export async function action({ request, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoAdmin(request, env, reglasPlataforma.segundoFactor);
    encabezados = acceso.encabezados;
    const servicio = servicioDeSegundoFactor(acceso.sesion, env);
    const formulario = datosDeFormulario(await request.formData());

    if (formulario.intento === "empezar") {
      return data({ alta: await servicio.empezar(acceso.sesion) }, { headers: encabezados });
    }
    const nueva = await servicio.comprobar(
      acceso.sesion,
      validar(esquemaSegundoFactor, formulario),
    );
    // Solo la cookie nueva: la renovada de antes ya no sirve.
    return redirect(destino(request), {
      headers: { "Set-Cookie": await cookieDeSesion(nueva, leerEntorno(env).SESION_SECRETO) },
    });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export default function SegundoFactor({ loaderData, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state !== "idle";
  // Va aparte del formulario del código: si el código falla, el QR se queda en pantalla.
  const inicio = useFetcher<typeof action>();
  const alta = inicio.data && "alta" in inicio.data ? inicio.data.alta : null;
  const errorInicio = inicio.data && "error" in inicio.data ? inicio.data.error : undefined;
  const fallo = actionData && "error" in actionData ? actionData : undefined;
  const activando = loaderData.paso === "activar";
  const errorCodigo = fallo?.campos?.codigo;

  return (
    <MarcoAcceso>
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold">
          {activando ? "Protege tu cuenta" : "Escribe tu código"}
        </h1>
        <p className="text-lg text-ink-soft">
          {activando
            ? "Las cuentas de administración piden, además de la contraseña, un código que cambia cada 30 segundos en tu celular."
            : "Abre tu app autenticadora y copia el código de InariMex."}
        </p>
      </header>

      {activando && !alta ? (
        <inicio.Form method="post" className="flex flex-col gap-5">
          {errorInicio && <Aviso tono="error">{errorInicio}</Aviso>}
          <p className="text-ink-soft">
            Necesitas una app como Google Authenticator, Microsoft Authenticator o 1Password. Si no
            tienes una, instálala antes de seguir.
          </p>
          <input type="hidden" name="intento" value="empezar" />
          <Boton type="submit" anchoCompleto cargando={inicio.state !== "idle"}>
            Ya la tengo, seguir
          </Boton>
        </inicio.Form>
      ) : (
        <Form method="post" noValidate className="flex flex-col gap-5">
          {fallo?.error && !errorCodigo && <Aviso tono="error">{fallo.error}</Aviso>}
          {alta && <ClaveNueva qr={alta.qr} clave={alta.clave} />}
          <Campo
            etiqueta="Código de 6 números"
            name="codigo"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={7}
            required
            error={errorCodigo}
          />
          <Boton type="submit" anchoCompleto cargando={enviando}>
            {activando ? "Activar y entrar" : "Entrar"}
          </Boton>
        </Form>
      )}

      <footer className="flex flex-col gap-3 border-t border-mist pt-6 text-ink-soft">
        {!activando && (
          <p>¿Perdiste tu celular o cambiaste de app? Pide ayuda al equipo de HummingX.</p>
        )}
        <Form method="post" action="/salir">
          <Boton type="submit" variante="texto" className="-ml-5">
            Salir y usar otra cuenta
          </Boton>
        </Form>
      </footer>
    </MarcoAcceso>
  );
}
