import { esquemaAvisosVistos } from "@inarimex/esquemas";
import { unir } from "@inarimex/ui";
import { useEffect, useState } from "react";
import { data, Link, useFetcher } from "react-router";
import { servicioDeAvisos } from "../../../server/dominios/plataforma";
import {
  datosDeFormulario,
  errorDeFormulario,
  validar,
  verificarOrigen,
} from "../../../server/nucleo";
import { avisosVistos } from "../../features/avisos/Campana";
import { MarcoCuenta } from "../../features/cuenta/MarcoCuenta";
import { ZorroDice } from "../../features/recorrido/Zorro";
import { encabezadosPrivados } from "../admin/acceso.server";
import { entrarAMiCuenta, errorDeCuenta, siYaNoHayCuenta } from "../cuenta/acceso.server";
import type { Route } from "./+types/lista";

// RF-61 · Centro de avisos. La misma pantalla para candidato y empresa.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Mis avisos · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { sesion, encabezados } = await entrarAMiCuenta(request, env);
  try {
    const lista = await servicioDeAvisos(sesion, env).lista();
    return data(
      { ...lista, rol: sesion.rol === "empresa" ? ("empresa" as const) : ("candidato" as const) },
      { headers: encabezados },
    );
  } catch (error) {
    siYaNoHayCuenta(error, request);
    throw error;
  }
}

/** Marca como leídos los que ya estaban en pantalla; lo que llegue después sigue como nuevo. */
export async function action({ request, context }: Route.ActionArgs) {
  try {
    verificarOrigen(request);
  } catch (error) {
    return errorDeFormulario(error);
  }
  const env = context.cloudflare.env;
  const { sesion, encabezados } = await entrarAMiCuenta(request, env);
  try {
    const { hasta } = validar(esquemaAvisosVistos, datosDeFormulario(await request.formData()));
    await servicioDeAvisos(sesion, env).marcarLeidos(hasta);
    return data({ listo: true as const }, { headers: encabezados });
  } catch (error) {
    return errorDeCuenta(error, request, encabezados);
  }
}

export default function MisAvisos({ loaderData }: Route.ComponentProps) {
  const { avisos, hasta, rol } = loaderData;
  // Los que eran nuevos al abrir siguen señalados mientras la pantalla está abierta.
  const [nuevos] = useState(() => new Set(avisos.filter((a) => a.nuevo).map((a) => a.id)));
  const { submit, data: respuesta } = useFetcher<typeof action>();

  // Verlos los marca. Va en un POST aparte: abrir un enlace no debe cambiar nada.
  useEffect(() => {
    if (hasta) submit({ hasta }, { method: "post", action: "/avisos" });
  }, [hasta, submit]);
  useEffect(() => {
    if (respuesta && "listo" in respuesta) avisosVistos();
  }, [respuesta]);

  return (
    <MarcoCuenta rol={rol} titulo="Mis avisos">
      {avisos.length === 0 ? (
        <ZorroDice>
          {rol === "empresa"
            ? "Aquí te dejo los avisos de tu empresa y de tus vacantes. Por ahora no tengo ninguno."
            : "Aquí te dejo los avisos de tus postulaciones. Por ahora no tengo ninguno."}
        </ZorroDice>
      ) : (
        <ul className="flex flex-col divide-y divide-mist border-y border-mist">
          {avisos.map((a) => {
            const nuevo = nuevos.has(a.id);
            return (
              <li key={a.id}>
                <Link to={a.ruta} className="flex gap-3 py-4 hover:bg-sky-100">
                  <span
                    aria-hidden="true"
                    className={unir("mt-2 size-2 shrink-0 rounded-full", nuevo && "bg-orange")}
                  />
                  <span className="flex min-w-0 flex-col gap-1">
                    <span
                      className={unir(
                        "text-pretty break-words text-navy",
                        nuevo && "font-semibold",
                      )}
                    >
                      {nuevo && <span className="sr-only">Nuevo: </span>}
                      {a.titulo}
                    </span>
                    {a.nota && <span className="break-words text-ink-soft">{a.nota}</span>}
                    <span className="text-sm text-ink-muted">{a.cuando}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <Link
        to="/avisos/preferencias"
        className="inline-flex min-h-11 items-center text-sky-600 underline-offset-4 hover:underline"
      >
        Elegir qué correos recibo
      </Link>
    </MarcoCuenta>
  );
}
