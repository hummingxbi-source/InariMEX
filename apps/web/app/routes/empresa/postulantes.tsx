import { IconoRegresar, unir } from "@inarimex/ui";
import { data, Link } from "react-router";
import { PESTANAS, type Pestana, servicioDePostulantes } from "../../../server/dominios/empresa";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import { NotaZorro } from "../../features/vacantes/NotaZorro";
import {
  NOMBRE_PESTANA,
  TarjetaPostulante,
  textoExperiencia,
} from "../../features/vacantes/Postulantes";
import type { Route } from "./+types/postulantes";
import {
  empresaDeLaSesion,
  encabezadosPrivados,
  entrarComoEmpresa,
  errorDeCarga,
  idDeVacante,
} from "./acceso.server";

// RF-40 · Bandeja por vacante: pestañas por estado con contador, de quien más coincide a quien
// menos. PENDIENTE: "Solo quienes cumplen" (RN-15), chip de video (RN-16), distancia, foto y
// vista de tabla en escritorio.

export function meta({ data }: Route.MetaArgs) {
  return [{ title: `Postulantes · ${data?.vacante.titulo ?? "Vacante"} · InariMex` }];
}

export const headers = encabezadosPrivados;

const VACIO: Record<Pestana, string> = {
  nuevos: "Todavía no hay postulantes nuevos. En cuanto alguien se postule, aparece aquí.",
  en_revision: "Nadie está en revisión todavía.",
  entrevista: "Todavía no invitas a nadie a entrevista.",
  contratados: "Todavía no marcas a nadie como contratado.",
  descartados: "No has descartado a nadie.",
};

export async function loader({ request, context, params }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoEmpresa(request, env);
  const empresa = await empresaDeLaSesion(acceso, env);
  try {
    const b = await servicioDePostulantes(acceso.sesion, env).bandeja(
      acceso.usuario.id,
      idDeVacante(params),
    );
    const pedida = new URL(request.url).searchParams.get("pestana");
    const pestana: Pestana = PESTANAS.includes(pedida as Pestana) ? (pedida as Pestana) : "nuevos";
    return data(
      {
        empresa: empresa.nombreComercial,
        vacante: b.vacante,
        pestana,
        cuentas: b.cuentas,
        total: PESTANAS.reduce((s, p) => s + b.cuentas[p], 0),
        postulantes: b.postulantes[pestana].map((p) => ({
          postulacionId: p.postulacionId,
          estado: p.estado,
          coincidencia: p.coincidencia,
          nombre: p.nombre,
          municipio: p.municipio,
          ultimaExperiencia: p.ultimaExperiencia,
          tieneFoto: p.tieneFoto,
          experiencia: textoExperiencia(p.mesesExperiencia, p.sinExperiencia),
        })),
      },
      { headers: acceso.encabezados },
    );
  } catch (error) {
    errorDeCarga(error, acceso.encabezados);
  }
}

export default function Postulantes({ loaderData }: Route.ComponentProps) {
  const { vacante, pestana, cuentas, total, postulantes } = loaderData;
  return (
    <MarcoEmpresa empresa={loaderData.empresa}>
      <nav aria-label="Regresar">
        <Link
          to={`/empresa/vacantes/${vacante.id}`}
          className="inline-flex min-h-11 items-center gap-1.5 text-sky-600 underline-offset-4 hover:underline"
        >
          <IconoRegresar tamano={18} />
          {vacante.titulo}
        </Link>
      </nav>

      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-navy sm:text-3xl">Postulantes</h1>
        <p className="text-ink-soft">
          {total === 1 ? "1 persona se postuló" : `${total} personas se postularon`}. Primero quien
          más coincide con la vacante.
        </p>
      </header>

      <nav aria-label="Estados" className="-mx-4 overflow-x-auto px-4">
        <ul className="flex gap-2">
          {PESTANAS.map((p) => (
            <li key={p}>
              <Link
                to={`?pestana=${p}`}
                aria-current={p === pestana ? "page" : undefined}
                className={unir(
                  "inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-full border px-4 font-medium",
                  p === pestana
                    ? "border-navy bg-navy text-paper-2"
                    : "border-mist bg-paper-2 text-navy hover:border-sky-300",
                )}
              >
                {NOMBRE_PESTANA[p]}
                <span className="tabular-nums">{cuentas[p]}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {postulantes.length === 0 ? (
        total === 0 ? (
          <NotaZorro>
            Todavía nadie se postula a esta vacante. En cuanto alguien lo haga, te lo muestro aquí
            con su CV.
          </NotaZorro>
        ) : (
          <p className="text-ink-soft">{VACIO[pestana]}</p>
        )
      ) : (
        <ul className="flex flex-col gap-3">
          {postulantes.map((p) => (
            <li key={p.postulacionId}>
              <TarjetaPostulante vacanteId={vacante.id} p={p} />
            </li>
          ))}
        </ul>
      )}
    </MarcoEmpresa>
  );
}
