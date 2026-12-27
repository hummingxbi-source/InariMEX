import { esquemaRecuperar } from "@inarimex/esquemas";
import { Aviso, Boton, Campo } from "@inarimex/ui";
import { Form, Link, useNavigation, useSearchParams } from "react-router";
import { servicioDeAcceso } from "../../../server/dominios/plataforma";
import {
  datosDeFormulario,
  errorDeFormulario,
  ipDe,
  leerEntorno,
  type RespuestaDeFormulario,
  validar,
  verificarOrigen,
} from "../../../server/nucleo";
import { MarcoAcceso } from "../../features/auth/MarcoAcceso";
import { Turnstile } from "../../features/auth/Turnstile";
import type { Route } from "./+types/recuperar";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Recupera tu contraseña · InariMex" }];
}

export function loader({ context }: Route.LoaderArgs) {
  return { llaveTurnstile: leerEntorno(context.cloudflare.env).TURNSTILE_LLAVE_SITIO };
}

export async function action({ request, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  try {
    verificarOrigen(request);
    const formulario = datosDeFormulario(await request.formData());
    const datos = validar(esquemaRecuperar, {
      ...formulario,
      tokenHumano: formulario["cf-turnstile-response"] ?? "",
    });
    await servicioDeAcceso(env, new URL(request.url).origin).pedirRecuperacion(
      datos,
      ipDe(request),
    );
    // El mismo mensaje exista o no la cuenta.
    return {
      mensaje:
        "Si ese correo tiene cuenta en InariMex, te enviamos un enlace para cambiar tu contraseña. Revisa también tu correo no deseado.",
    } satisfies RespuestaDeFormulario;
  } catch (error) {
    return errorDeFormulario(error);
  }
}

export default function Recuperar({ loaderData, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state === "submitting";
  const respuesta: RespuestaDeFormulario | undefined = actionData;
  // Si vienes de "Entrar", tu correo ya viene escrito.
  const [parametros] = useSearchParams();
  const correoInicial = (parametros.get("correo") ?? "").slice(0, 254);

  return (
    <MarcoAcceso>
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold">Recupera tu contraseña</h1>
        <p className="text-lg text-ink-soft">
          Escribe el correo de tu cuenta y te mandamos un enlace para crear una nueva.
        </p>
      </header>

      {respuesta?.mensaje ? (
        <Aviso tono="exito" titulo="Revisa tu correo">
          {respuesta.mensaje}
        </Aviso>
      ) : (
        <Form method="post" noValidate className="flex flex-col gap-5">
          {respuesta?.error && <Aviso tono="error">{respuesta.error}</Aviso>}
          <Campo
            etiqueta="Correo"
            name="correo"
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            defaultValue={correoInicial}
            error={respuesta?.campos?.correo}
          />
          <Turnstile
            llave={loaderData.llaveTurnstile}
            reiniciarCon={actionData}
            error={respuesta?.campos?.tokenHumano}
          />
          <Boton type="submit" anchoCompleto cargando={enviando}>
            Enviarme el enlace
          </Boton>
        </Form>
      )}

      <Link
        to="/entrar"
        className="inline-flex min-h-11 items-center text-sky-600 underline-offset-4 hover:underline"
      >
        Regresar a iniciar sesión
      </Link>
    </MarcoAcceso>
  );
}
