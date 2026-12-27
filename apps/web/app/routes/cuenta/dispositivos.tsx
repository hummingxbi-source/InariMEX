import { esquemaCerrarDispositivo } from "@inarimex/esquemas";
import { Aviso, Boton } from "@inarimex/ui";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { servicioDeDispositivos } from "../../../server/dominios/plataforma";
import {
  datosDeFormulario,
  errorDeFormulario,
  validar,
  verificarOrigen,
} from "../../../server/nucleo";
import { MarcoCuenta } from "../../features/cuenta/MarcoCuenta";
import { encabezadosPrivados } from "../admin/acceso.server";
import type { Route } from "./+types/dispositivos";
import { entrarAMiCuenta, errorDeCuenta, siYaNoHayCuenta } from "./acceso.server";

// RF-06 · Los dispositivos que tienen mi cuenta abierta (D-124).

export function meta(_: Route.MetaArgs) {
  return [{ title: "Mis dispositivos · InariMex" }];
}

export const headers = encabezadosPrivados;

const DIA = new Intl.DateTimeFormat("es-MX", {
  dateStyle: "long",
  timeZone: "America/Mexico_City",
});

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { sesion, encabezados } = await entrarAMiCuenta(request, env);
  try {
    const abiertos = await servicioDeDispositivos(sesion, env).abiertos();
    return data(
      {
        rol: sesion.rol === "empresa" ? ("empresa" as const) : ("candidato" as const),
        abiertos: abiertos.map((d) => ({ ...d, visto: DIA.format(new Date(d.visto)) })),
        hecho: new URL(request.url).searchParams.has("hecho"),
      },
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
    const datos = validar(esquemaCerrarDispositivo, datosDeFormulario(await request.formData()));
    await servicioDeDispositivos(sesion, env).cerrar(datos);
    return redirect("/cuenta/dispositivos?hecho=1", { headers: encabezados });
  } catch (error) {
    return errorDeCuenta(error, request, encabezados);
  }
}

export default function MisDispositivos({ loaderData, actionData }: Route.ComponentProps) {
  const { rol, abiertos, hecho } = loaderData;
  const cerrando = useNavigation().formData?.get("id");
  const otros = abiertos.filter((d) => !d.actual).length;

  return (
    <MarcoCuenta rol={rol} titulo="Mis dispositivos" regresar="cuenta">
      {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}
      {hecho && !actionData && (
        <Aviso tono="exito" role="status">
          Listo. Ahí se cierra tu cuenta en menos de una hora.
        </Aviso>
      )}
      <p className="text-lg text-ink-soft">
        {otros > 0
          ? "Tu cuenta está abierta en estos dispositivos. Cierra los que ya no uses."
          : "Tu cuenta solo está abierta en este dispositivo."}
      </p>
      <ul className="flex flex-col divide-y divide-mist border-y border-mist">
        {abiertos.map((d) => (
          <li key={d.id} className="flex items-center justify-between gap-4 py-4">
            <div className="flex min-w-0 flex-col gap-1">
              <span className="text-lg font-semibold text-navy">{d.nombre}</span>
              <span className="text-ink-soft">
                {d.actual ? "Es el que usas ahora" : `Última vez: ${d.visto}`}
              </span>
            </div>
            {!d.actual && (
              <Form method="post">
                <input type="hidden" name="id" value={d.id} />
                <Boton
                  type="submit"
                  variante="contorno"
                  aria-label={`Cerrar ${d.nombre}`}
                  disabled={Boolean(cerrando)}
                  cargando={cerrando === d.id}
                >
                  Cerrar
                </Boton>
              </Form>
            )}
          </li>
        ))}
      </ul>
      {otros > 1 && (
        <Form method="post">
          <input type="hidden" name="id" value="todos" />
          <Boton
            type="submit"
            anchoCompleto
            disabled={Boolean(cerrando)}
            cargando={cerrando === "todos"}
          >
            Cerrar todos los demás
          </Boton>
        </Form>
      )}
      {otros > 0 && (
        <p className="text-ink-soft">
          ¿No reconoces alguno?{" "}
          <Link
            to="/cuenta/contrasena"
            className="text-sky-600 underline underline-offset-4 hover:text-navy"
          >
            Cambia tu contraseña
          </Link>
          : también cierra todos los demás.
        </p>
      )}
    </MarcoCuenta>
  );
}
