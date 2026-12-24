import { esquemaConfirmar } from "@inarimex/esquemas";
import { Aviso, Boton } from "@inarimex/ui";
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
import type { Route } from "./+types/confirmar";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Confirma tu correo · InariMex" }, { name: "robots", content: "noindex" }];
}

// Igual que /restablecer: abrir el enlace no gasta el token; se confirma al tocar el botón.
export function loader({ request }: Route.LoaderArgs) {
  const tokenHash = new URL(request.url).searchParams.get("token_hash");
  return { tokenHash: tokenHash && tokenHash.length <= 500 ? tokenHash : null };
}

export async function action({ request, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  try {
    verificarOrigen(request);
    const datos = validar(esquemaConfirmar, datosDeFormulario(await request.formData()));
    const sesion = await servicioDeAcceso(env, new URL(request.url).origin).confirmar(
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

export default function Confirmar({ loaderData, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state === "submitting";

  return (
    <MarcoAcceso>
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold">Confirma tu correo</h1>
        <p className="text-lg text-ink-soft">Un paso más y tu cuenta queda lista.</p>
      </header>

      {loaderData.tokenHash ? (
        <Form method="post" className="flex flex-col gap-5">
          {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}
          <input type="hidden" name="tokenHash" value={loaderData.tokenHash} />
          <Boton type="submit" anchoCompleto cargando={enviando}>
            Confirmar mi correo
          </Boton>
        </Form>
      ) : (
        <Aviso tono="error" titulo="Este enlace no sirve">
          Puede que esté incompleto o que ya se haya usado.
        </Aviso>
      )}

      <Link
        to="/entrar"
        className="inline-flex min-h-11 items-center text-sky-600 underline-offset-4 hover:underline"
      >
        Ir a iniciar sesión
      </Link>
    </MarcoAcceso>
  );
}
