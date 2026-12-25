import { clasesBoton, Tarjeta } from "@inarimex/ui";
import { data, Link, redirect } from "react-router";
import { servicioDeCvAbiertos } from "../../../server/dominios/empresa";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import { NotaZorro } from "../../features/vacantes/NotaZorro";
import type { Route } from "./+types/cv-abiertos";
import {
  empresaDeLaSesion,
  encabezadosPrivados,
  entrarComoEmpresa,
  errorDeCarga,
} from "./acceso.server";

// Registro de quién abrió qué CV (EMPRESA-CIERRE 4.4, regla 11). Solo el dueño: es un control sobre
// su propio equipo. Sin contacto del candidato; solo quién lo abrió, de qué sucursal y cuándo.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Quién abrió qué CV · InariMex" }];
}

export const headers = encabezadosPrivados;

/** "8 ene 2027, 14:30" en hora del centro de México. */
const FECHA = new Intl.DateTimeFormat("es-MX", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Mexico_City",
});

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoEmpresa(request, env);
  const empresa = await empresaDeLaSesion(acceso, env);
  if (empresa.rol !== "dueno") throw redirect("/empresa", { headers: acceso.encabezados });
  try {
    const pagina = Math.max(0, Number(new URL(request.url).searchParams.get("p") ?? "0") || 0);
    const { cvs, hayMas } = await servicioDeCvAbiertos(acceso.sesion, env).listar(pagina);
    return data(
      {
        empresa: empresa.nombreComercial,
        pagina,
        hayMas,
        cvs: cvs.map((c) => ({
          id: c.id,
          candidato: c.candidato ?? "Candidato",
          quien: c.quien ?? "Alguien que ya no está en tu empresa",
          sucursal: c.sucursal,
          origen: c.origen === "base" ? "desde la base de talentos" : "desde una postulación",
          fecha: FECHA.format(new Date(c.fecha)),
        })),
      },
      { headers: acceso.encabezados },
    );
  } catch (error) {
    errorDeCarga(error, acceso.encabezados);
  }
}

export default function CvAbiertos({ loaderData }: Route.ComponentProps) {
  const { cvs, pagina, hayMas } = loaderData;
  return (
    <MarcoEmpresa
      empresa={loaderData.empresa}
      titulo="Quién abrió qué CV"
      detalle="El registro de los CV que abrió tu equipo. Solo tú, como dueño, lo ves."
      regresar={{ a: "/empresa", texto: "Inicio" }}
    >
      {cvs.length === 0 ? (
        <NotaZorro>
          Todavía nadie de tu equipo abre un CV. Cuando lo hagan, aquí verás quién lo abrió, de qué
          sucursal y cuándo.
        </NotaZorro>
      ) : (
        <>
          <ul className="flex flex-col gap-3">
            {cvs.map((c) => (
              <li key={c.id}>
                <Tarjeta>
                  <p className="font-semibold text-navy">{c.candidato}</p>
                  <p className="text-sm text-ink-soft">
                    {c.quien}
                    {c.sucursal ? ` · ${c.sucursal}` : ""} · {c.origen}
                  </p>
                  <p className="mt-1 text-sm text-ink-muted">{c.fecha}</p>
                </Tarjeta>
              </li>
            ))}
          </ul>
          <div className="flex justify-between">
            {pagina > 0 ? (
              <Link to={`?p=${pagina - 1}`} className={clasesBoton("contorno")}>
                Anteriores
              </Link>
            ) : (
              <span />
            )}
            {hayMas && (
              <Link to={`?p=${pagina + 1}`} className={clasesBoton("contorno")}>
                Ver más
              </Link>
            )}
          </div>
        </>
      )}
    </MarcoEmpresa>
  );
}
