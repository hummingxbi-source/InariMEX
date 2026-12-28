import { clasesBoton, Tarjeta } from "@inarimex/ui";
import { data, Link } from "react-router";
import { servicioDeHeadhunting } from "../../../server/dominios/plataforma";
import { MarcoAdmin } from "../../features/admin/MarcoAdmin";
import { fechaHora, NOMBRE_HEADHUNTING, NOMBRE_REVISION } from "../../features/admin/textos";
import type { Route } from "./+types/headhunting";
import { encabezadosPrivados, entrarComoAdmin, errorDeCarga } from "./acceso.server";

// RF-71 · Todas las solicitudes de headhunting.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Headhunting · InariMex" }, { name: "robots", content: "noindex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { sesion, encabezados } = await entrarComoAdmin(request, env);
  try {
    const solicitudes = await servicioDeHeadhunting(sesion, env).lista();
    return data({ solicitudes }, { headers: encabezados });
  } catch (error) {
    return errorDeCarga(error);
  }
}

export default function Headhunting({ loaderData }: Route.ComponentProps) {
  const { solicitudes } = loaderData;
  return (
    <MarcoAdmin
      titulo="Headhunting"
      detalle="Los puestos que las empresas nos pidieron buscar. Arriba está lo que espera respuesta tuya."
      regresar={{ a: "/admin", texto: "Por revisar" }}
    >
      {solicitudes.length === 0 ? (
        <Tarjeta>
          <p className="text-lg text-navy">Todavía no hay solicitudes.</p>
        </Tarjeta>
      ) : (
        <ul className="flex flex-col gap-3">
          {solicitudes.map((s) => (
            <li
              key={s.id}
              className="flex flex-col gap-4 rounded-tarjeta border border-mist bg-paper-2 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6"
            >
              <div className="min-w-0">
                <h2 className="text-lg font-semibold break-words text-navy">{s.puesto}</h2>
                <p className="break-words text-ink-soft">
                  {`${s.empresa} · ${s.plazas === 1 ? "1 plaza" : `${s.plazas} plazas`}`}
                </p>
                <p className="text-navy">
                  {[
                    NOMBRE_HEADHUNTING[s.estado],
                    s.espera === "terna_contestada" && NOMBRE_REVISION[s.espera],
                    s.responsable && `la atiende ${s.responsable}`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <p className="text-sm text-ink-muted">{fechaHora(s.creadoEn)}</p>
              </div>
              <Link
                to={`/admin/headhunting/${s.id}`}
                className={clasesBoton("contorno")}
                aria-label={`Abrir ${s.puesto} de ${s.empresa}`}
              >
                Abrir
              </Link>
            </li>
          ))}
        </ul>
      )}
    </MarcoAdmin>
  );
}
