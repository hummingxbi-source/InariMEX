import { esquemaBorrarCuenta } from "@inarimex/esquemas";
import { Aviso, Boton, Campo, Casilla, clasesBoton } from "@inarimex/ui";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { servicioDeCuenta } from "../../../server/dominios/plataforma";
import {
  cookieDeCierre,
  datosDeFormulario,
  errorDeFormulario,
  validar,
  verificarOrigen,
} from "../../../server/nucleo";
import { MarcoCuenta } from "../../features/cuenta/MarcoCuenta";
import { encabezadosPrivados } from "../admin/acceso.server";
import type { Route } from "./+types/borrar";
import { entrarAMiCuenta, errorDeCuenta, siYaNoHayCuenta } from "./acceso.server";

// RF-06 y RN-26 · Borrar mi cuenta. La misma pantalla para candidato y empresa.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Borrar mi cuenta · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { sesion, encabezados } = await entrarAMiCuenta(request, env);
  try {
    const situacion = await servicioDeCuenta(sesion, env).situacion();
    return data(
      { rol: sesion.rol === "empresa" ? ("empresa" as const) : ("candidato" as const), situacion },
      { headers: encabezados },
    );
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
    const datos = validar(esquemaBorrarCuenta, datosDeFormulario(await request.formData()));
    await servicioDeCuenta(sesion, env).borrar(datos);
  } catch (error) {
    return errorDeCuenta(error, request, encabezados);
  }
  return redirect("/cuenta/borrada", { headers: { "Set-Cookie": cookieDeCierre() } });
}

const SE_BORRA = {
  candidato: [
    "Tu CV, tu foto y tus datos de contacto.",
    "Tus postulaciones. Las empresas ya no podrán verlas, aunque estén en proceso.",
    "Tus vacantes guardadas y tus avisos.",
  ],
  empresa: [
    "Tu nombre, tu correo y tus datos de contacto.",
    "Tu acceso a la empresa. La empresa y sus vacantes siguen con el resto del equipo.",
  ],
};

export default function BorrarCuenta({ loaderData, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state !== "idle";
  const { rol, situacion } = loaderData;

  if (situacion === "unico_dueno") {
    return (
      <MarcoCuenta rol={rol} titulo="Borrar mi cuenta" regresar="cuenta">
        <p className="text-lg text-ink-soft">
          Eres la única persona dueña de tu empresa. Si te vas, nadie podría administrarla.
        </p>
        <p className="text-ink-soft">
          Deja a otra persona como dueña desde tu equipo y después vuelve aquí. Por ahora no se
          puede cerrar la empresa completa desde la app.
        </p>
        <Link to="/empresa/equipo" className={clasesBoton("principal", true)}>
          Ir a mi equipo
        </Link>
      </MarcoCuenta>
    );
  }

  const campos = actionData?.campos ?? {};
  return (
    <MarcoCuenta rol={rol} titulo="Borrar mi cuenta" regresar="cuenta">
      <div className="flex flex-col gap-3">
        <p className="text-lg text-ink-soft">Esto se borra y no se puede recuperar:</p>
        <ul className="flex list-disc flex-col gap-2 pl-5 text-navy">
          {SE_BORRA[rol].map((renglon) => (
            <li key={renglon}>{renglon}</li>
          ))}
        </ul>
        <p className="text-ink-soft">
          Por seguridad conservamos un registro de los movimientos de la cuenta, sin tu nombre ni tu
          correo. Si hiciste un reporte que sigue abierto, lo terminamos de revisar sin tu nombre.
        </p>
      </div>
      <Form method="post" className="flex flex-col gap-5">
        {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}
        <Campo
          etiqueta="Tu contraseña"
          name="contrasena"
          type="password"
          autoComplete="current-password"
          required
          error={campos.contrasena}
        />
        <div className="flex flex-col gap-1">
          <Casilla
            name="confirmo"
            required
            etiqueta="Entiendo que mis datos no se pueden recuperar"
          />
          {campos.confirmo && (
            <p className="text-sm font-semibold text-orange-texto">{campos.confirmo}</p>
          )}
        </div>
        <Boton type="submit" anchoCompleto cargando={enviando}>
          Borrar mi cuenta
        </Boton>
      </Form>
    </MarcoCuenta>
  );
}
