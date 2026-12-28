import { Aviso, Boton } from "@inarimex/ui";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { servicioDeCuenta } from "../../../server/dominios/plataforma";
import { errorDeFormulario, verificarOrigen } from "../../../server/nucleo";
import { MarcoCuenta } from "../../features/cuenta/MarcoCuenta";
import { encabezadosPrivados } from "../admin/acceso.server";
import type { Route } from "./+types/inicio";
import { entrarAMiCuenta, errorDeCuenta, siYaNoHayCuenta } from "./acceso.server";

// RF-06 · Mi cuenta. La misma pantalla para candidato y empresa.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Mi cuenta · InariMex" }];
}

export const headers = encabezadosPrivados;

const HECHO: Record<string, string> = {
  correo: "Listo, ya cambiaste tu correo. Desde ahora entras con el nuevo.",
  escribirme: "Listo, vuelvo a escribirte a este correo.",
  contrasena:
    "Listo, ya cambiaste tu contraseña. En tus demás dispositivos la sesión se cierra en menos de una hora.",
};

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { sesion, encabezados } = await entrarAMiCuenta(request, env);
  try {
    const cuenta = servicioDeCuenta(sesion, env);
    const [correo, noLlega] = await Promise.all([cuenta.correo(), cuenta.correoNoLlega()]);
    return data(
      {
        rol: sesion.rol === "empresa" ? ("empresa" as const) : ("candidato" as const),
        correo,
        noLlega,
        hecho: HECHO[new URL(request.url).searchParams.get("hecho") ?? ""] ?? null,
      },
      { headers: encabezados },
    );
  } catch (error) {
    siYaNoHayCuenta(error, request);
    throw error;
  }
}

/** Volver a escribirle a una dirección que rebotó o que marcó un correo como no deseado (D-122). */
export async function action({ request, context }: Route.ActionArgs) {
  try {
    verificarOrigen(request);
  } catch (error) {
    return errorDeFormulario(error);
  }
  const env = context.cloudflare.env;
  const { sesion, encabezados } = await entrarAMiCuenta(request, env);
  try {
    await servicioDeCuenta(sesion, env).volverAEscribirme();
    return redirect("/cuenta?hecho=escribirme", { headers: encabezados });
  } catch (error) {
    return errorDeCuenta(error, request, encabezados);
  }
}

const NO_LLEGA = {
  rebote: "Tu buzón me regresó un correo. Revisa que siga activo y que esté bien escrito.",
  queja: "Marcaste uno de mis correos como no deseado, así que ya no te escribo.",
};

const OPCIONES = [
  {
    a: "/cuenta/correo",
    titulo: "Cambiar mi correo",
    detalle: "Te mando un código al de siempre y otro al nuevo.",
  },
  {
    a: "/cuenta/contrasena",
    titulo: "Cambiar mi contraseña",
    detalle: "Te pido la actual para saber que eres tú.",
  },
  {
    a: "/cuenta/dispositivos",
    titulo: "Mis dispositivos",
    detalle: "Dónde está abierta tu cuenta. Puedes cerrarla desde aquí.",
  },
  {
    a: "/avisos/preferencias",
    titulo: "Elegir qué correos recibo",
    detalle: "Los importantes sobre tu cuenta llegan siempre.",
  },
  {
    a: "/cuenta/datos",
    titulo: "Descargar mis datos",
    detalle: "Un archivo con tu cuenta y lo que has hecho aquí.",
  },
  {
    a: "/ayuda",
    titulo: "Preguntas frecuentes",
    detalle: "Quién ve tus datos, cómo funciona cada cosa y qué hacer si algo no te cuadra.",
  },
  {
    a: "/cuenta/borrar",
    titulo: "Borrar mi cuenta",
    detalle: "Se borran tus datos y no se pueden recuperar.",
  },
];

export default function MiCuenta({ loaderData, actionData }: Route.ComponentProps) {
  const { rol, correo, noLlega, hecho } = loaderData;
  const enviando = useNavigation().state !== "idle";
  return (
    <MarcoCuenta rol={rol} titulo="Mi cuenta">
      {hecho && (
        <Aviso tono="exito" role="status">
          {hecho}
        </Aviso>
      )}
      <div className="flex flex-col gap-1">
        <p className="text-sm text-ink-muted">Entras con</p>
        <p className="text-lg break-words text-navy">{correo}</p>
      </div>
      {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}
      {noLlega && (
        <Form method="post" className="flex flex-col gap-3">
          <Aviso tono="atencion" titulo="No te llegan mis correos">
            {NO_LLEGA[noLlega]}
          </Aviso>
          <Boton type="submit" cargando={enviando}>
            Volver a escribirme
          </Boton>
        </Form>
      )}
      <ul className="flex flex-col divide-y divide-mist border-y border-mist">
        {OPCIONES.map(({ a, titulo, detalle }) => (
          <li key={a}>
            <Link to={a} className="flex flex-col gap-1 py-4 hover:bg-sky-100">
              <span className="text-lg font-semibold text-navy">{titulo}</span>
              <span className="text-ink-soft">{detalle}</span>
            </Link>
          </li>
        ))}
      </ul>
    </MarcoCuenta>
  );
}
