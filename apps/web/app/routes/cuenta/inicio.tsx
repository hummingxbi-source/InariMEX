import { Aviso } from "@inarimex/ui";
import { data, Link } from "react-router";
import { servicioDeCuenta } from "../../../server/dominios/plataforma";
import { MarcoCuenta } from "../../features/cuenta/MarcoCuenta";
import { encabezadosPrivados } from "../admin/acceso.server";
import type { Route } from "./+types/inicio";
import { entrarAMiCuenta, siYaNoHayCuenta } from "./acceso.server";

// RF-06 · Mi cuenta. La misma pantalla para candidato y empresa.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Mi cuenta · InariMex" }];
}

export const headers = encabezadosPrivados;

const HECHO: Record<string, string> = {
  correo: "Listo, ya cambiaste tu correo. Desde ahora entras con el nuevo.",
  contrasena:
    "Listo, ya cambiaste tu contraseña. En tus demás dispositivos la sesión se cierra en menos de una hora.",
};

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { sesion, encabezados } = await entrarAMiCuenta(request, env);
  try {
    return data(
      {
        rol: sesion.rol === "empresa" ? ("empresa" as const) : ("candidato" as const),
        correo: await servicioDeCuenta(sesion, env).correo(),
        hecho: HECHO[new URL(request.url).searchParams.get("hecho") ?? ""] ?? null,
      },
      { headers: encabezados },
    );
  } catch (error) {
    siYaNoHayCuenta(error, request);
    throw error;
  }
}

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
    a: "/cuenta/borrar",
    titulo: "Borrar mi cuenta",
    detalle: "Se borran tus datos y no se pueden recuperar.",
  },
];

export default function MiCuenta({ loaderData }: Route.ComponentProps) {
  const { rol, correo, hecho } = loaderData;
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
