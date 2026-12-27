import { unir } from "@inarimex/ui";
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
    const url = new URL(request.url);
    const pedida = url.searchParams.get("pestana");
    const pestana: Pestana = PESTANAS.includes(pedida as Pestana) ? (pedida as Pestana) : "nuevos";
    // RF-40 · "Solo quienes cumplen" está activo por defecto. Null = la vacante no tenía preguntas.
    const soloCumplen = url.searchParams.get("cumplen") !== "0";
    const deLaPestana = b.postulantes[pestana];
    const visibles = soloCumplen
      ? deLaPestana.filter((p) => p.cumpleDescarte !== false)
      : deLaPestana;
    return data(
      {
        empresa: empresa.nombreComercial,
        vacante: b.vacante,
        pestana,
        cuentas: b.cuentas,
        total: PESTANAS.reduce((s, p) => s + b.cuentas[p], 0),
        soloCumplen,
        ocultosPorFiltro: deLaPestana.length - visibles.length,
        postulantes: visibles.map((p) => ({
          postulacionId: p.postulacionId,
          estado: p.estado,
          coincidencia: p.coincidencia,
          nombre: p.nombre,
          municipio: p.municipio,
          ultimaExperiencia: p.ultimaExperiencia,
          tieneFoto: p.tieneFoto,
          cumpleDescarte: p.cumpleDescarte,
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
  const { vacante, pestana, cuentas, total, postulantes, soloCumplen, ocultosPorFiltro } =
    loaderData;
  return (
    <MarcoEmpresa
      empresa={loaderData.empresa}
      titulo="Postulantes"
      detalle={`${total === 1 ? "1 persona se postuló" : `${total} personas se postularon`}. Primero quien más coincide con la vacante.`}
      regresar={{ a: `/empresa/vacantes/${vacante.id}`, texto: vacante.titulo }}
    >
      {/* El embudo (D-102): cada estado es una casilla con su número grande, sin desplazamiento
          horizontal. En celular, tres arriba y dos abajo; en pantalla grande, los cinco en fila.
          Descartados va aparte, más tenue: no es un paso hacia adelante. */}
      <nav aria-label="Estados de los postulantes">
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {PESTANAS.map((p) => {
            const activa = p === pestana;
            const descarte = p === "descartados";
            return (
              <li key={p} className="flex">
                <Link
                  to={`?pestana=${p}`}
                  aria-current={activa ? "page" : undefined}
                  className={unir(
                    "presionable flex w-full flex-col justify-between gap-1 rounded-campo border px-3 py-2.5 text-left",
                    activa
                      ? "border-navy bg-navy text-paper-2"
                      : descarte
                        ? "border-dashed border-mist bg-paper text-ink-muted hover:border-sky-300"
                        : "border-mist bg-paper-2 text-navy hover:border-sky-300",
                  )}
                >
                  <span
                    className={unir(
                      "text-2xl leading-none font-semibold tabular-nums",
                      activa ? "text-orange-300" : descarte ? "text-ink-muted" : "text-navy",
                    )}
                  >
                    {cuentas[p]}
                  </span>
                  <span className="text-sm leading-tight font-medium">{NOMBRE_PESTANA[p]}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {(ocultosPorFiltro > 0 || !soloCumplen) && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="text-ink-soft">
            {soloCumplen
              ? ocultosPorFiltro === 1
                ? "Ocultamos 1 persona que no cumple los requisitos."
                : `Ocultamos ${ocultosPorFiltro} personas que no cumplen los requisitos.`
              : "Mostrando a todos, cumplan o no."}
          </span>
          <Link
            to={`?pestana=${pestana}${soloCumplen ? "&cumplen=0" : ""}`}
            className="font-medium text-sky-600 underline-offset-4 hover:underline"
          >
            {soloCumplen ? "Ver a todos" : "Solo quienes cumplen"}
          </Link>
        </div>
      )}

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
