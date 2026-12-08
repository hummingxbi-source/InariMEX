import { esquemaEntrar } from "@inarimex/esquemas";
import { Aviso, Boton, Campo, Casilla, clasesBoton } from "@inarimex/ui";
import { Form, Link, redirect, useNavigation, useSearchParams } from "react-router";
import { destinoTrasEntrar, servicioDeAcceso } from "../../../server/dominios/plataforma";
import {
  cookieDeSesion,
  datosDeFormulario,
  errorDeFormulario,
  ipDe,
  leerEntorno,
  obtenerSesion,
  validar,
  verificarOrigen,
} from "../../../server/nucleo";
import { MarcoAcceso } from "../../features/auth/MarcoAcceso";
import { Turnstile } from "../../features/auth/Turnstile";
import type { Route } from "./+types/entrar";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Inicia sesión · InariMex" }];
}

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { sesion } = await obtenerSesion(request, env);
  if (sesion) {
    throw redirect(
      destinoTrasEntrar(sesion.rol, new URL(request.url).searchParams.get("siguiente")),
    );
  }
  return { llaveTurnstile: leerEntorno(env).TURNSTILE_LLAVE_SITIO };
}

export async function action({ request, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  try {
    verificarOrigen(request);
    const formulario = datosDeFormulario(await request.formData());
    const datos = validar(esquemaEntrar, {
      ...formulario,
      tokenHumano: formulario["cf-turnstile-response"] ?? "",
    });
    const acceso = servicioDeAcceso(env, new URL(request.url).origin);
    const sesion = await acceso.entrar(datos, ipDe(request));
    return redirect(destinoTrasEntrar(sesion.rol, datos.siguiente), {
      headers: { "Set-Cookie": await cookieDeSesion(sesion, leerEntorno(env).SESION_SECRETO) },
    });
  } catch (error) {
    return errorDeFormulario(error);
  }
}

export default function Entrar({ loaderData, actionData }: Route.ComponentProps) {
  const navegacion = useNavigation();
  const [parametros] = useSearchParams();
  const enviando = navegacion.state === "submitting";
  const campos = actionData?.campos ?? {};

  return (
    <MarcoAcceso>
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold">Inicia sesión</h1>
        <p className="text-lg text-ink-soft">Entra a tu cuenta de InariMex.</p>
      </header>

      <Form method="post" noValidate className="flex flex-col gap-5">
        {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}
        <input type="hidden" name="siguiente" value={parametros.get("siguiente") ?? ""} />
        <Campo
          etiqueta="Correo"
          name="correo"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          error={campos.correo}
        />
        <Campo
          etiqueta="Contraseña"
          name="contrasena"
          type="password"
          autoComplete="current-password"
          required
          error={campos.contrasena}
        />
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <Casilla name="recordar" etiqueta="Recordarme en este dispositivo" />
          <Link
            to="/recuperar"
            className="inline-flex min-h-11 items-center text-base text-sky-600 underline-offset-4 hover:underline"
          >
            Olvidé mi contraseña
          </Link>
        </div>
        <Turnstile
          llave={loaderData.llaveTurnstile}
          reiniciarCon={actionData}
          error={campos.tokenHumano}
        />
        <Boton type="submit" anchoCompleto cargando={enviando}>
          Entrar
        </Boton>
      </Form>

      <footer className="flex flex-col gap-6 border-t border-mist pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-ink-soft">¿Aún no tienes cuenta?</p>
          <Link to="/registro" className={clasesBoton("secundario")}>
            Crear cuenta gratis
          </Link>
        </div>
        <p className="text-sm text-ink-muted">
          Protegido por Cloudflare Turnstile. Al entrar aceptas el Aviso de privacidad y los
          Términos.
        </p>
      </footer>
    </MarcoAcceso>
  );
}
