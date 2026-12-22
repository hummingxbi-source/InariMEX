import { Aviso, clasesBoton, Tarjeta } from "@inarimex/ui";
import { data, Link } from "react-router";
import { servicioDeVerificaciones } from "../../../server/dominios/plataforma";
import { MarcoAdmin } from "../../features/admin/MarcoAdmin";
import { espera, NOMBRE_REVISION } from "../../features/admin/textos";
import type { Route } from "./+types/inicio";
import { encabezadosPrivados, entrarComoAdmin, errorDeCarga } from "./acceso.server";

// Cola de verificación de empresas: lo más antiguo primero. PENDIENTE (C): tablero (RF-80) y
// moderación.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Empresas por revisar · InariMex" }, { name: "robots", content: "noindex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { sesion, encabezados } = await entrarComoAdmin(request, env);
  try {
    const cola = await servicioDeVerificaciones(sesion, env).cola();
    return data({ ...cola, ahora: Date.now() }, { headers: encabezados });
  } catch (error) {
    return errorDeCarga(error);
  }
}

export default function ColaDeVerificacion({ loaderData }: Route.ComponentProps) {
  const { porRevisar, porBorrar, en69b, ahora } = loaderData;
  return (
    <MarcoAdmin
      titulo="Empresas por revisar"
      detalle="Les prometimos respuesta en hasta 1 día hábil. Arriba está quien lleva más tiempo esperando."
    >
      {porBorrar.length > 0 && (
        <Aviso tono="error">
          <p>Quedaron documentos personales sin borrar. Ábrela y bórralos:</p>
          <ul className="mt-1">
            {porBorrar.map((e) => (
              <li key={e.id}>
                <Link to={`/admin/empresas/${e.id}`} className="underline underline-offset-4">
                  {e.nombre}
                </Link>
              </li>
            ))}
          </ul>
        </Aviso>
      )}
      {en69b.length > 0 && (
        <Aviso tono="error">
          <p>Estas empresas verificadas aparecieron en la lista 69-B del SAT:</p>
          <ul className="mt-1">
            {en69b.map((e) => (
              <li key={`${e.empresaId}-${e.rfc}`}>
                <Link
                  to={`/admin/empresas/${e.empresaId}`}
                  className="underline underline-offset-4"
                >
                  {e.empresa}
                </Link>
                {` · ${e.rfc} · ${e.situacion}`}
              </li>
            ))}
          </ul>
        </Aviso>
      )}
      {porRevisar.length === 0 ? (
        <Tarjeta>
          <p className="text-lg text-navy">No hay empresas esperando.</p>
          <p className="mt-1 text-ink-soft">
            Cuando una mande sus datos, aparece aquí para que la revises.
          </p>
        </Tarjeta>
      ) : (
        <ul className="flex flex-col gap-3">
          {porRevisar.map((e) => (
            <li
              key={`${e.tipo}-${e.id}`}
              className="flex flex-col gap-4 rounded-tarjeta border border-mist bg-paper-2 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6"
            >
              <div className="min-w-0">
                <h2 className="text-lg font-semibold break-words text-navy">{e.empresa}</h2>
                <p className="text-ink-soft">
                  {NOMBRE_REVISION[e.tipo]}
                  {e.detalle && ` · ${e.detalle}`}
                </p>
                <p className="text-sm text-ink-muted">{espera(e.desde, ahora)}</p>
              </div>
              <Link
                to={`/admin/empresas/${e.empresaId}?revisar=${e.id}`}
                className={clasesBoton("contorno")}
                aria-label={`Revisar ${e.empresa}`}
              >
                Revisar
              </Link>
            </li>
          ))}
        </ul>
      )}
    </MarcoAdmin>
  );
}
