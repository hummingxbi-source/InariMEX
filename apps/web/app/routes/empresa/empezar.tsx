import { IconoFlecha } from "@inarimex/ui";
import { data, Link, redirect } from "react-router";
import { servicioDeEmpresa, servicioDeVerificacion } from "../../../server/dominios/empresa";
import { PasoRegistro } from "../../features/registro-empresa/PasoRegistro";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import { NotaZorro } from "../../features/vacantes/NotaZorro";
import type { Route } from "./+types/empezar";
import { encabezadosPrivados, entrarComoEmpresa } from "./acceso.server";

// RF-110 · Primer ingreso: una sola pregunta que decide las pantallas que siguen (D-051, D-054).
// No se guarda: si alguien se equivoca, agrega otra sucursal después sin volver a registrarse.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Empecemos · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { usuario, sesion, encabezados } = await entrarComoEmpresa(request, env);
  if (await servicioDeEmpresa(sesion, env).obtenerMia(usuario.id)) {
    throw redirect("/empresa", { headers: encabezados });
  }
  return data(
    { conIdentificacion: await servicioDeVerificacion(sesion, env).pideIdentificacion() },
    { headers: encabezados },
  );
}

const OPCIONES = [
  {
    valor: "una",
    titulo: "Solo una",
    texto: "Un restaurante, una clínica o una escuela, aunque sea parte de una cadena.",
  },
  {
    valor: "varias",
    titulo: "Varias",
    texto: "Llevas la contratación de dos o más sucursales de la misma empresa.",
  },
] as const;

export default function Empezar({ loaderData }: Route.ComponentProps) {
  return (
    <MarcoEmpresa>
      <NotaZorro>
        Te doy la bienvenida a InariMex. En unos minutos dejamos lista tu empresa.
      </NotaZorro>
      <PasoRegistro
        paso="sucursales"
        conIdentificacion={loaderData.conIdentificacion}
        descripcion="Cuenta solo las que tú vas a manejar. Puedes agregar más después."
      />
      <ul className="flex flex-col gap-3">
        {OPCIONES.map((o) => (
          <li key={o.valor}>
            <Link
              to={`/empresa/perfil?sucursales=${o.valor}`}
              className="flex items-center gap-4 rounded-tarjeta border border-mist bg-paper-2 p-5 hover:border-navy focus-visible:outline-3 focus-visible:outline-sky-500"
            >
              <span className="flex flex-1 flex-col gap-1">
                <span className="text-lg font-semibold text-navy">{o.titulo}</span>
                <span className="text-ink-soft">{o.texto}</span>
              </span>
              <IconoFlecha tamano={20} className="shrink-0 text-sky-600" />
            </Link>
          </li>
        ))}
      </ul>
    </MarcoEmpresa>
  );
}
