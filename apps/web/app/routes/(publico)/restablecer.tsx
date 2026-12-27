import { esquemaRestablecer } from "@inarimex/esquemas";
import { Aviso, Boton, Campo } from "@inarimex/ui";
import { Form, Link, redirect, useNavigation } from "react-router";
import { destinoTrasEntrar, servicioDeAcceso } from "../../../server/dominios/plataforma";
import {
  cookieDeSesion,
  datosDeFormulario,
  errorDeFormulario,
  ipDe,
  leerEntorno,
  validar,
  verificarOrigen,
} from "../../../server/nucleo";
import { MarcoAcceso } from "../../features/auth/MarcoAcceso";
import type { Route } from "./+types/restablecer";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Crea tu contraseña nueva · InariMex" }, { name: "robots", content: "noindex" }];
}

// Abrir el enlace no cambia nada: el token se usa hasta que la persona envía el formulario,
// así los escáneres de correo que abren enlaces no lo gastan.
export function loader({ request }: Route.LoaderArgs) {
  const tokenHash = new URL(request.url).searchParams.get("token_hash");
  return { tokenHash: tokenHash && tokenHash.length <= 500 ? tokenHash : null };
}

export async function action({ request, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  try {
    verificarOrigen(request);
    const datos = validar(esquemaRestablecer, datosDeFormulario(await request.formData()));
    const sesion = await servicioDeAcceso(env, new URL(request.url).origin).restablecer(
      datos,
      ipDe(request),
    );
    return redirect(destinoTrasEntrar(sesion.rol), {
      headers: { "Set-Cookie": await cookieDeSesion(sesion, leerEntorno(env).SESION_SECRETO) },
    });
  } catch (error) {
    return errorDeFormulario(error);
  }
}

export default function Restablecer({ loaderData, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state === "submitting";
  const campos = actionData?.campos ?? {};

  return (
    <MarcoAcceso>
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold">Crea tu contraseña nueva</h1>
        <p className="text-lg text-ink-soft">Usa al menos 10 caracteres.</p>
      </header>

      {loaderData.tokenHash ? (
        <Form method="post" noValidate className="flex flex-col gap-5">
          {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}
          <input type="hidden" name="tokenHash" value={loaderData.tokenHash} />
          <Campo
            etiqueta="Contraseña nueva"
            name="contrasena"
            type="password"
            autoComplete="new-password"
            required
            minLength={10}
            error={campos.contrasena}
          />
          <Campo
            etiqueta="Repite tu contraseña nueva"
            name="confirmacion"
            type="password"
            autoComplete="new-password"
            required
            error={campos.confirmacion}
          />
          <Boton type="submit" anchoCompleto cargando={enviando}>
            Guardar contraseña
          </Boton>
        </Form>
      ) : (
        <Aviso tono="error" titulo="Este enlace no sirve">
          Puede que esté incompleto o que ya se haya usado.
        </Aviso>
      )}

      <Link
        to="/recuperar"
        className="inline-flex min-h-11 items-center text-sky-600 underline-offset-4 hover:underline"
      >
        Pedir un enlace nuevo
      </Link>
    </MarcoAcceso>
  );
}
