import { esquemaCambiarContrasena } from "@inarimex/esquemas";
import { Aviso, Boton, Campo } from "@inarimex/ui";
import { data, Form, redirect, useNavigation } from "react-router";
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
import type { Route } from "./+types/contrasena";
import { entrarAMiCuenta, errorDeCuenta } from "./acceso.server";

// RF-06 · Cambiar mi contraseña. La misma pantalla para candidato y empresa.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Cambiar mi contraseña · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const { sesion, encabezados } = await entrarAMiCuenta(request, context.cloudflare.env);
  const rol = sesion.rol === "empresa" ? ("empresa" as const) : ("candidato" as const);
  return data({ rol }, { headers: encabezados });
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
    const datos = validar(esquemaCambiarContrasena, datosDeFormulario(await request.formData()));
    const nueva = await servicioDeCuenta(sesion, env).cambiarContrasena(datos);
    return redirect("/cuenta?hecho=contrasena", {
      headers: { "Set-Cookie": await cookieDeSesion(nueva, leerEntorno(env).SESION_SECRETO) },
    });
  } catch (error) {
    return errorDeCuenta(error, request, encabezados);
  }
}

export default function CambiarContrasena({ loaderData, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state !== "idle";
  const campos = actionData?.campos ?? {};
  return (
    <MarcoCuenta rol={loaderData.rol} titulo="Cambiar mi contraseña" regresar="cuenta">
      <p className="text-lg text-ink-soft">
        Usa al menos 10 caracteres. En tus demás dispositivos tendrás que volver a entrar.
      </p>
      <Form method="post" noValidate className="flex flex-col gap-5">
        {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}
        <Campo
          etiqueta="Tu contraseña actual"
          name="actual"
          type="password"
          autoComplete="current-password"
          required
          error={campos.actual}
        />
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
    </MarcoCuenta>
  );
}
