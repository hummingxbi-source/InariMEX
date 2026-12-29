import { clasesBoton } from "@inarimex/ui";
import { data, Link } from "react-router";
import {
  diaLargo,
  NOMBRE_MOMENTO,
  nombreDeCompra,
  totalDe,
} from "../../features/cv/descarga-textos";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import { ZorroDice } from "../../features/recorrido/Zorro";
import type { Route } from "./+types/cv-compras";
import { descargaDelCandidato, encabezadosPrivados, entrarComoCandidato } from "./acceso.server";
import { compraParaTi } from "./compra-cv.server";

// RF-13 y RF-54 · "Mis compras": cada CV que pagó, en qué va y su comprobante.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Mis compras · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoCandidato(request, env);
  const compras = await descargaDelCandidato(env, acceso).compras();
  return data({ compras: compras.map(compraParaTi) }, { headers: acceso.encabezados });
}

export default function MisCompras({ loaderData }: Route.ComponentProps) {
  const { compras } = loaderData;
  return (
    <MarcoCandidato pestana="cv">
      <Link
        to="/candidato/cv"
        className="inline-flex min-h-11 items-center self-start text-sky-600 hover:underline"
      >
        ← Mi CV
      </Link>
      <h1 className="text-2xl font-semibold text-navy">Mis compras</h1>
      {compras.length === 0 ? (
        <div className="flex flex-col gap-4">
          <ZorroDice>
            Todavía no compras nada. Cuando descargues tu CV en PDF, aquí lo tienes.
          </ZorroDice>
          <Link to="/candidato/cv" className={clasesBoton("principal", true)}>
            Ver mi CV
          </Link>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {compras.map((c) => (
            <li key={c.id}>
              <Link
                to={`/candidato/cv/compras/${c.id}`}
                className="flex flex-col gap-1 rounded-tarjeta border border-mist bg-paper-2 p-4 transition-colors hover:border-sky-300"
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className="font-semibold text-navy">{nombreDeCompra(c.diseno)}</span>
                  <span className="text-navy tabular-nums">{totalDe(c.centavos)}</span>
                </span>
                <span className="text-sm text-ink-soft">{diaLargo(c.creadaEn)}</span>
                <span className="text-sm font-semibold text-navy">
                  {c.momento === "lista" && c.vigenteHasta
                    ? `Descárgalo hasta el ${diaLargo(c.vigenteHasta)}`
                    : NOMBRE_MOMENTO[c.momento]}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </MarcoCandidato>
  );
}
