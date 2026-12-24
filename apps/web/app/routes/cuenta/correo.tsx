import { esquemaCambiarCorreo, esquemaCodigoDeCorreo } from "@inarimex/esquemas";
import { Aviso, Boton, Campo } from "@inarimex/ui";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { servicioDeCuenta } from "../../../server/dominios/plataforma";
import {
  cookieDeSesion,
  datosDeFormulario,
  errorDeFormulario,
  leerEntorno,
  validar,
  verificarOrigen,
} from "../../../server/nucleo";
import { MarcoCuenta } from "../../features/cuenta/MarcoCuenta";
import { encabezadosPrivados } from "../admin/acceso.server";
import type { Route } from "./+types/correo";
import { entrarAMiCuenta, errorDeCuenta, siYaNoHayCuenta } from "./acceso.server";

// RF-06 · Cambiar mi correo: contraseña, código del correo actual y código del nuevo.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Cambiar mi correo · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { sesion, encabezados } = await entrarAMiCuenta(request, env);
  const paso = new URL(request.url).searchParams.get("codigo");
  const buzon = paso === "actual" || paso === "nuevo" ? paso : null;
  const rol = sesion.rol === "empresa" ? ("empresa" as const) : ("candidato" as const);
  try {
    const servicio = servicioDeCuenta(sesion, env);
    const [actual, nuevo] = await Promise.all([servicio.correo(), servicio.correoPorConfirmar()]);
    // Sin un cambio en curso no hay código que escribir: se empieza por el principio.
    const codigo = buzon && nuevo ? { buzon, correo: buzon === "actual" ? actual : nuevo } : null;
    return data({ rol, actual, codigo }, { headers: encabezados });
  } catch (error) {
    siYaNoHayCuenta(error, request);
    throw error;
  }
}

export async function action({ request, context }: Route.ActionArgs) {
  try {
    verificarOrigen(request);
  } catch (error) {
    return errorDeFormulario(error);
  }
  const env = context.cloudflare.env;
  const { sesion, encabezados } = await entrarAMiCuenta(request, env);
  try {
    const formulario = datosDeFormulario(await request.formData());
    const servicio = servicioDeCuenta(sesion, env);
    if (!("buzon" in formulario)) {
      await servicio.pedirCambioDeCorreo(validar(esquemaCambiarCorreo, formulario));
      return redirect("/cuenta/correo?codigo=actual", { headers: encabezados });
    }
    const datos = validar(esquemaCodigoDeCorreo, formulario);
    const nueva = await servicio.confirmarCodigoDeCorreo(datos);
    if (!nueva) {
      const falta = datos.buzon === "actual" ? "nuevo" : "actual";
      return redirect(`/cuenta/correo?codigo=${falta}`, { headers: encabezados });
    }
    return redirect("/cuenta?hecho=correo", {
      headers: { "Set-Cookie": await cookieDeSesion(nueva, leerEntorno(env).SESION_SECRETO) },
    });
  } catch (error) {
    return errorDeCuenta(error, request, encabezados);
  }
}

export default function CambiarCorreo({ loaderData, actionData }: Route.ComponentProps) {
  const { rol, actual, codigo } = loaderData;
  const enviando = useNavigation().state !== "idle";
  const campos = actionData?.campos ?? {};
  const error = actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>;

  if (codigo) {
    const primero = codigo.buzon === "actual";
    return (
      <MarcoCuenta rol={rol} titulo="Cambiar mi correo" regresar="cuenta">
        <div className="flex flex-col gap-1">
          <p className="text-sm text-ink-muted">{primero ? "Código 1 de 2" : "Código 2 de 2"}</p>
          <p className="text-lg text-ink-soft">
            {primero
              ? "Escribe el código que llegó a tu correo de siempre: "
              : "Ahora el que llegó a tu correo nuevo: "}
            <strong className="break-words text-navy">{codigo.correo}</strong>
          </p>
        </div>
        {/* La llave vacía el campo al pasar del primer código al segundo. */}
        <Form key={codigo.buzon} method="post" noValidate className="flex flex-col gap-5">
          {error}
          <input type="hidden" name="buzon" value={codigo.buzon} />
          <Campo
            etiqueta="Código de 6 números"
            name="codigo"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            required
            error={campos.codigo}
          />
          <Boton type="submit" anchoCompleto cargando={enviando}>
            {primero ? "Seguir" : "Cambiar mi correo"}
          </Boton>
        </Form>
        <Link
          to="/cuenta/correo"
          className="inline-flex min-h-11 items-center self-start text-sky-600 underline underline-offset-4"
        >
          Pedir otros códigos o usar otro correo
        </Link>
      </MarcoCuenta>
    );
  }

  return (
    <MarcoCuenta rol={rol} titulo="Cambiar mi correo" regresar="cuenta">
      <p className="text-lg text-ink-soft">
        Hoy entras con <strong className="break-words text-navy">{actual}</strong>. Te mando un
        código a ese correo y otro al nuevo.
      </p>
      <Form method="post" noValidate className="flex flex-col gap-5">
        {error}
        <Campo
          etiqueta="Tu correo nuevo"
          name="correo"
          type="email"
          autoComplete="email"
          required
          error={campos.correo}
        />
        <Campo
          etiqueta="Tu contraseña"
          name="contrasena"
          type="password"
          autoComplete="current-password"
          required
          error={campos.contrasena}
        />
        <Boton type="submit" anchoCompleto cargando={enviando}>
          Mandarme los códigos
        </Boton>
      </Form>
    </MarcoCuenta>
  );
}
