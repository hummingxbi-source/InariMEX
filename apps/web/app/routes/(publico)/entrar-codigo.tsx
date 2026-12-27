import { esquemaEntrarConCodigo, esquemaPedirCodigo } from "@inarimex/esquemas";
import { Aviso, Boton, Campo, Casilla } from "@inarimex/ui";
import { data, Form, Link, redirect, useNavigation, useSearchParams } from "react-router";
import { destinoTrasEntrar, servicioDeAcceso } from "../../../server/dominios/plataforma";
import {
  datosDeFormulario,
  errorDeFormulario,
  ipDe,
  leerEntorno,
  obtenerSesion,
  type RespuestaDeFormulario,
  validar,
  verificarOrigen,
} from "../../../server/nucleo";
import { abrirSesion } from "../../abrir-sesion.server";
import { MarcoAcceso } from "../../features/auth/MarcoAcceso";
import { RevisaTuCorreo } from "../../features/auth/RevisaTuCorreo";
import { Turnstile } from "../../features/auth/Turnstile";
import type { Route } from "./+types/entrar-codigo";

// RF-03 · Entrar con un código por correo, sin contraseña (D-125).

export function meta(_: Route.MetaArgs) {
  return [{ title: "Entra con un código · InariMex" }];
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

/** Con `enviado` la pantalla pide el código. */
type Respuesta = RespuestaDeFormulario & {
  enviado?: { correo: string; recordar: boolean; siguiente: string };
};

export async function action({ request, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let enviado: Respuesta["enviado"];
  try {
    verificarOrigen(request);
    const formulario = datosDeFormulario(await request.formData());
    const acceso = servicioDeAcceso(env, new URL(request.url).origin);

    if (formulario.intento === "codigo") {
      const { correo = "", siguiente = "" } = formulario;
      // Si el código falla, se queda en este paso.
      enviado = { correo, siguiente, recordar: formulario.recordar === "on" };
      const datos = validar(esquemaEntrarConCodigo, formulario);
      const sesion = await acceso.entrarConCodigo(datos, ipDe(request));
      return redirect(destinoTrasEntrar(sesion.rol, datos.siguiente), {
        headers: await abrirSesion(request, sesion, env),
      });
    }

    const datos = validar(esquemaPedirCodigo, {
      ...formulario,
      tokenHumano: formulario["cf-turnstile-response"] ?? "",
    });
    await acceso.pedirCodigo(datos, ipDe(request));
    const { correo, recordar, siguiente = "" } = datos;
    return data<Respuesta>({ enviado: { correo, recordar, siguiente } });
  } catch (error) {
    const { data: respuesta, init } = errorDeFormulario(error);
    return data<Respuesta>({ ...respuesta, ...(enviado ? { enviado } : {}) }, init ?? undefined);
  }
}

export default function EntrarConCodigo({ loaderData, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state === "submitting";
  const [parametros] = useSearchParams();
  const siguiente = parametros.get("siguiente") ?? "";
  const campos = actionData?.campos ?? {};
  const enviado = actionData?.enviado;

  if (enviado) {
    const conCorreo = new URLSearchParams({ correo: enviado.correo, siguiente: enviado.siguiente });
    return (
      <MarcoAcceso>
        <RevisaTuCorreo
          correo={enviado.correo}
          titulo="Revisa tu correo"
          texto={
            <>
              Si <strong className="break-all text-navy">{enviado.correo}</strong> tiene cuenta, te
              llegó un código. Escríbelo aquí para entrar.
            </>
          }
          confirmar="Entrar"
          ocultos={{
            siguiente: enviado.siguiente,
            // Como una casilla: sin marcar no viaja.
            ...(enviado.recordar ? { recordar: "on" } : {}),
          }}
          errorCodigo={campos.codigo}
          error={actionData.error}
          reenviado={false}
          reenviar={`/entrar/codigo?${conCorreo}`}
          corregir={`/entrar/codigo?${new URLSearchParams({ siguiente: enviado.siguiente })}`}
        />
      </MarcoAcceso>
    );
  }

  return (
    <MarcoAcceso>
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold">Entra con un código</h1>
        <p className="text-lg text-ink-soft">
          Escribe tu correo y te mando un código de 6 números. No necesitas tu contraseña.
        </p>
      </header>

      {/* La llave vacía el correo al volver por "Me equivoqué de correo". */}
      <Form
        key={parametros.get("correo") ?? ""}
        method="post"
        noValidate
        className="flex flex-col gap-5"
      >
        {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}
        <input type="hidden" name="siguiente" value={siguiente} />
        <Campo
          etiqueta="Correo"
          name="correo"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          defaultValue={(parametros.get("correo") ?? "").slice(0, 254)}
          error={campos.correo}
        />
        <Casilla name="recordar" defaultChecked etiqueta="Recordarme en este dispositivo" />
        <Turnstile
          llave={loaderData.llaveTurnstile}
          reiniciarCon={actionData}
          error={campos.tokenHumano}
        />
        <Boton type="submit" anchoCompleto cargando={enviando}>
          Mandarme el código
        </Boton>
      </Form>

      <Link
        to={`/entrar?${new URLSearchParams({ siguiente })}`}
        className="inline-flex min-h-11 items-center text-sky-600 underline-offset-4 hover:underline"
      >
        Entrar con mi contraseña
      </Link>
    </MarcoAcceso>
  );
}
