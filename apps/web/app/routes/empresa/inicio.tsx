import { clasesBoton, Tarjeta } from "@inarimex/ui";
import { data, Link } from "react-router";
import { servicioDeVacantes } from "../../../server/dominios/empresa";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import { NotaZorro } from "../../features/vacantes/NotaZorro";
import { NOMBRE_ESTADO, rutaPaso } from "../../features/vacantes/textos";
import type { Route } from "./+types/inicio";
import {
  empresaDeLaSesion,
  encabezadosPrivados,
  entrarComoEmpresa,
  errorDeCarga,
} from "./acceso.server";

// Inicio de la empresa (Parte B). Sin empresa registrada, manda al primer ingreso (/empresa/perfil).

export function meta(_: Route.MetaArgs) {
  return [{ title: "Mis vacantes · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoEmpresa(request, env);
  const empresa = await empresaDeLaSesion(acceso, env);
  const parametros = new URL(request.url).searchParams;
  try {
    const vacantes = await servicioDeVacantes(acceso.sesion, env).listarMias(acceso.usuario.id);
    return data(
      {
        empresa: empresa.nombreComercial,
        bienvenida: parametros.get("bienvenida") === "1",
        perfilGuardado: parametros.get("perfil") === "guardado",
        vacantes: vacantes.map((v) => ({ id: v.id, titulo: v.titulo, estado: v.estado })),
      },
      { headers: acceso.encabezados },
    );
  } catch (error) {
    errorDeCarga(error, acceso.encabezados);
  }
}

export default function InicioEmpresa({ loaderData }: Route.ComponentProps) {
  const { vacantes, bienvenida, perfilGuardado } = loaderData;
  return (
    <MarcoEmpresa empresa={loaderData.empresa}>
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-navy sm:text-3xl">Mis vacantes</h1>
        <p className="text-ink-soft">{loaderData.empresa}</p>
      </header>

      {bienvenida && (
        <NotaZorro>
          Listo, tu empresa quedó registrada. Ya puedes publicar tu primera vacante.
        </NotaZorro>
      )}
      {perfilGuardado && <p className="text-sm text-ink-muted">Guardé los cambios de tu perfil.</p>}

      <Link to="/empresa/vacantes/nueva" className={clasesBoton("principal", true)}>
        Publicar vacante
      </Link>

      {vacantes.length === 0 ? (
        !bienvenida && (
          <NotaZorro>
            Aún no publicas vacantes. Cuando publiques la primera, aquí verás cuántos días le
            quedan.
          </NotaZorro>
        )
      ) : (
        <ul className="flex flex-col gap-3">
          {vacantes.map((v) => (
            <li key={v.id}>
              <Tarjeta className="flex items-center justify-between gap-3 p-4 sm:p-5">
                <Link
                  to={rutaPaso(v.id, v.estado === "borrador" ? "puesto" : "revisar")}
                  className="min-w-0 font-semibold text-navy hover:underline"
                >
                  <span className="block truncate">{v.titulo}</span>
                </Link>
                <span className="shrink-0 rounded-full bg-sky-100 px-3 py-1 text-sm text-navy">
                  {NOMBRE_ESTADO[v.estado]}
                </span>
              </Tarjeta>
            </li>
          ))}
        </ul>
      )}
    </MarcoEmpresa>
  );
}
