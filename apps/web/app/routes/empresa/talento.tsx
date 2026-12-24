import { esquemaIdEquipo, esquemaIdVacante } from "@inarimex/esquemas";
import { Aviso } from "@inarimex/ui";
import { data, Link, redirect } from "react-router";
import { servicioDeTalento } from "../../../server/dominios/empresa";
import { NoEncontrado, verificarOrigen } from "../../../server/nucleo";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import { NotaZorro } from "../../features/vacantes/NotaZorro";
import { FiltrosTalento, TarjetaTalento } from "../../features/vacantes/Talento";
import type { Route } from "./+types/talento";
import {
  empresaDeLaSesion,
  encabezadosPrivados,
  entrarComoEmpresa,
  errorConEncabezados,
  errorDeCarga,
} from "./acceso.server";

// RF-45 · Base de talentos: buscar candidatos, abrir su CV (gasta del límite), guardarlos e
// invitarlos a postularse. Los filtros viven en la URL. Sin contacto ni foto (D-050).

export function meta() {
  return [{ title: "Base de talentos · InariMex" }];
}

export const headers = encabezadosPrivados;

function filtrosDeLaUrl(url: URL) {
  const limpio = (clave: string) => (url.searchParams.get(clave) ?? "").trim();
  return {
    texto: limpio("q"),
    sector: limpio("sector"),
    municipio: limpio("municipio"),
    turno: limpio("turno"),
  };
}

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoEmpresa(request, env);
  const empresa = await empresaDeLaSesion(acceso, env);
  try {
    const url = new URL(request.url);
    const filtros = filtrosDeLaUrl(url);
    const talento = servicioDeTalento(acceso.sesion, env);
    const [resultados, vacantes] = await Promise.all([
      talento.buscar({
        texto: filtros.texto || undefined,
        sector: filtros.sector || undefined,
        municipio: filtros.municipio || undefined,
        turno: filtros.turno || undefined,
      }),
      talento.vacantesParaInvitar(),
    ]);
    const busco = Boolean(filtros.texto || filtros.sector || filtros.municipio || filtros.turno);
    return data(
      {
        empresa: empresa.nombreComercial,
        filtros,
        volver: url.search,
        vacantes,
        busco,
        resultados: resultados.map((t) => ({
          candidatoId: t.candidatoId,
          nombre: t.nombre,
          municipio: t.municipio,
          puestoDeseado: t.puestoDeseado,
          habilidades: t.habilidades,
          cumple: t.cumple,
          guardado: t.guardado,
          yaAbierto: t.yaAbierto,
        })),
      },
      { headers: acceso.encabezados },
    );
  } catch (error) {
    errorDeCarga(error, acceso.encabezados);
  }
}

export async function action({ request, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoEmpresa(request, env);
    encabezados = acceso.encabezados;
    const form = await request.formData();
    const intent = String(form.get("intent") ?? "");
    const candidatoId = esquemaIdEquipo.parse(form.get("candidatoId"));
    const talento = servicioDeTalento(acceso.sesion, env);
    const volver = String(form.get("volver") ?? "");

    if (intent === "guardar") await talento.guardar(candidatoId);
    else if (intent === "quitar") await talento.quitar(candidatoId);
    else if (intent === "invitar") {
      const vacanteId = esquemaIdVacante.parse(form.get("vacanteId"));
      await talento.invitar(vacanteId, candidatoId);
    } else throw new NoEncontrado();

    return redirect(`/empresa/talento${volver}`, { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export default function Talento({ loaderData, actionData }: Route.ComponentProps) {
  const { filtros, resultados, vacantes, volver, busco } = loaderData;
  const error =
    actionData && "error" in actionData && typeof actionData.error === "string"
      ? actionData.error
      : null;
  return (
    <MarcoEmpresa
      empresa={loaderData.empresa}
      titulo="Base de talentos"
      detalle="Busca personas por lo que saben, mira su CV e invítalas a tus vacantes."
    >
      <FiltrosTalento valores={filtros} />
      <p className="text-sm text-ink-soft">
        ¿Prefieres descubrir perfiles de corrido?{" "}
        <Link
          to="/empresa/talento/recorrido"
          className="font-medium text-sky-600 underline underline-offset-4"
        >
          Prueba el recorrido
        </Link>
        .
      </p>
      {error && <Aviso tono="error">{error}</Aviso>}

      {resultados.length === 0 ? (
        <NotaZorro>
          {busco
            ? "No encontré a nadie con esos filtros. Prueba con menos palabras o quita algún filtro."
            : "Busca por puesto, sector o zona para encontrar a tus próximos candidatos."}
        </NotaZorro>
      ) : (
        <ul className="flex flex-col gap-3">
          {resultados.map((t) => (
            <li key={t.candidatoId}>
              <TarjetaTalento t={t} vacantes={vacantes} volver={volver} />
            </li>
          ))}
        </ul>
      )}
    </MarcoEmpresa>
  );
}
