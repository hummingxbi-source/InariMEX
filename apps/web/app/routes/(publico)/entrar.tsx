import { esquemaEntrar } from "@inarimex/esquemas";
import { Aviso, Boton, Campo, Casilla, clasesBoton } from "@inarimex/ui";
import { useEffect, useState } from "react";
import { data, Form, Link, redirect, useNavigation, useSearchParams } from "react-router";
import {
  destinoTrasEntrar,
  MENSAJES_ACCESO,
  servicioDeAcceso,
} from "../../../server/dominios/plataforma";
import {
  datosDeFormulario,
  errorDeFormulario,
  ipDe,
  leerEntorno,
  obtenerSesion,
  validar,
  verificarOrigen,
} from "../../../server/nucleo";
import { abrirSesion } from "../../abrir-sesion.server";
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
      headers: await abrirSesion(request, sesion, env),
    });
  } catch (error) {
    const { data: respuesta, init } = errorDeFormulario(error);
    // Se decide aquí y no en la pantalla: usar allá el texto del servidor metía su código (los
    // correos, los permisos) en el JavaScript del navegador (D-115).
    const sinConfirmar = respuesta.error === MENSAJES_ACCESO.correoSinConfirmar;
    return data({ ...respuesta, sinConfirmar }, init ?? undefined);
  }
}

export default function Entrar({ loaderData, actionData }: Route.ComponentProps) {
  const navegacion = useNavigation();
  const [parametros] = useSearchParams();
  const enviando = navegacion.state === "submitting";
  const campos = actionData?.campos ?? {};
  // El correo se recuerda en este dispositivo para no escribirlo cada vez (solo el correo).
  const [correo, setCorreo] = useState("");
  useEffect(() => {
    try {
      setCorreo((actual) => actual || localStorage.getItem("inarimex:ultimo-correo") || "");
    } catch {
      // Sin almacenamiento (modo privado): se escribe a mano.
    }
  }, []);
  const recordarCorreo = () => {
    try {
      if (correo.includes("@")) localStorage.setItem("inarimex:ultimo-correo", correo.trim());
    } catch {
      // Nada que hacer.
    }
  };
  const sinConfirmar = actionData?.sinConfirmar ?? false;

  return (
    <MarcoAcceso>
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold">Inicia sesión</h1>
        <p className="text-lg text-ink-soft">Entra a tu cuenta de InariMex.</p>
      </header>

      {sinConfirmar && correo && (
        // En vez de un callejón sin salida: te mando el código otra vez y lo escribes aquí.
        <Form
          method="post"
          action="/registro"
          className="flex flex-col gap-3 rounded-tarjeta border border-orange bg-paper-2 p-4"
        >
          <p className="text-navy">
            Tu cuenta todavía no está confirmada. Te mando un código nuevo y lo escribes aquí mismo.
          </p>
          <input type="hidden" name="intento" value="reenviar" />
          <input type="hidden" name="correo" value={correo} />
          <Boton type="submit" anchoCompleto>
            Mandarme el código
          </Boton>
        </Form>
      )}

      <Form method="post" noValidate className="flex flex-col gap-5" onSubmit={recordarCorreo}>
        {actionData?.error && !sinConfirmar && <Aviso tono="error">{actionData.error}</Aviso>}
        <input type="hidden" name="siguiente" value={parametros.get("siguiente") ?? ""} />
        <Campo
          etiqueta="Correo"
          name="correo"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          value={correo}
          onChange={(e) => setCorreo(e.currentTarget.value)}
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
          <Casilla name="recordar" defaultChecked etiqueta="Recordarme en este dispositivo" />
          <Link
            to={
              correo.includes("@") ? `/recuperar?${new URLSearchParams({ correo })}` : "/recuperar"
            }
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
        <Link
          to={`/entrar/codigo?${new URLSearchParams({
            correo: correo.includes("@") ? correo : "",
            siguiente: parametros.get("siguiente") ?? "",
          })}`}
          className={clasesBoton("contorno", true)}
        >
          Entrar con un código por correo
        </Link>
      </Form>

      <footer className="flex flex-col gap-6 border-t border-mist pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-ink-soft">¿Aún no tienes cuenta?</p>
          <Link to="/vacantes-cerca" className={clasesBoton("secundario")}>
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
