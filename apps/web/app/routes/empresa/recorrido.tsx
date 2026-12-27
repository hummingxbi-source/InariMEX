import { esquemaIdEquipo, esquemaIdVacante } from "@inarimex/esquemas";
import { Aviso, clasesBoton } from "@inarimex/ui";
import { data, Link, redirect } from "react-router";
import { servicioDePlanes, servicioDeTalento } from "../../../server/dominios/empresa";
import { NoEncontrado, verificarOrigen } from "../../../server/nucleo";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import { NotaZorro } from "../../features/vacantes/NotaZorro";
import { TarjetaRecorrido } from "../../features/vacantes/TarjetaRecorrido";
import type { Route } from "./+types/recorrido";
import {
  empresaDeLaSesion,
  encabezadosPrivados,
  entrarComoEmpresa,
  errorConEncabezados,
  errorDeCarga,
} from "./acceso.server";

// Fase 4 · Recorrido de talento (EMPRESA-CIERRE 3.2 y 10.2 #3). Descubrir perfiles de corrido, un
// perfil a la vez, como un scroll de redes. Va solo en el plan que lo incluye (`planes.exploracion`,
// hoy el Plus); a los demás se les ofrece subir de plan. Reutiliza la base de talentos de la Fase 3.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Recorrido de talento · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoEmpresa(request, env);
  const empresa = await empresaDeLaSesion(acceso, env);
  try {
    const { plan } = await servicioDePlanes(acceso.sesion, env).resumen();
    // El recorrido lo incluye solo el plan con exploración (10.2 #3, por defecto el mayor).
    if (!plan?.exploracion) {
      return data(
        { empresa: empresa.nombreComercial, bloqueado: true as const },
        { headers: acceso.encabezados },
      );
    }
    const url = new URL(request.url);
    const pagina = Math.max(0, Number(url.searchParams.get("p") ?? "0") || 0);
    const talento = servicioDeTalento(acceso.sesion, env);
    const [resultados, vacantes] = await Promise.all([
      talento.buscar({ pagina }),
      talento.vacantesParaInvitar(),
    ]);
    return data(
      {
        empresa: empresa.nombreComercial,
        bloqueado: false as const,
        pagina,
        hayMas: resultados.length >= 24,
        volver: url.search,
        vacantes,
        perfiles: resultados.map((t) => ({
          candidatoId: t.candidatoId,
          nombre: t.nombre,
          municipio: t.municipio,
          puestoDeseado: t.puestoDeseado,
          habilidades: t.habilidades,
          disponibilidad: t.disponibilidad,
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
    const volver = String(form.get("volver") ?? "");
    const talento = servicioDeTalento(acceso.sesion, env);

    if (intent === "guardar") await talento.guardar(candidatoId);
    else if (intent === "quitar") await talento.quitar(candidatoId);
    else if (intent === "invitar") {
      const vacanteId = esquemaIdVacante.parse(form.get("vacanteId"));
      await talento.invitar(vacanteId, candidatoId);
    } else throw new NoEncontrado();

    return redirect(`/empresa/talento/recorrido${volver}`, { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export default function Recorrido({ loaderData, actionData }: Route.ComponentProps) {
  const error =
    actionData && "error" in actionData && typeof actionData.error === "string"
      ? actionData.error
      : null;

  if (loaderData.bloqueado) {
    return (
      <MarcoEmpresa
        empresa={loaderData.empresa}
        titulo="Recorrido de talento"
        regresar={{ a: "/empresa/talento", texto: "Base de talentos" }}
      >
        <Aviso tono="info" titulo="Disponible en el plan Plus">
          El recorrido te va mostrando perfiles de corrido para que descubras talento sin buscar. Lo
          incluye el plan Plus.
        </Aviso>
        <Link to="/empresa/plan" className={clasesBoton("principal")}>
          Ver planes
        </Link>
      </MarcoEmpresa>
    );
  }

  const { perfiles, vacantes, volver, pagina, hayMas } = loaderData;
  return (
    <MarcoEmpresa
      empresa={loaderData.empresa}
      titulo="Recorrido de talento"
      detalle="Descubre perfiles de corrido. Guarda a quien te late e invítalo a tus vacantes."
      regresar={{ a: "/empresa/talento", texto: "Base de talentos" }}
    >
      {error && <Aviso tono="error">{error}</Aviso>}
      {perfiles.length === 0 ? (
        <NotaZorro>
          Por ahora no tengo más perfiles para mostrarte. Vuelve pronto: la base crece todos los
          días.
        </NotaZorro>
      ) : (
        <>
          <NotaZorro>
            Te voy mostrando a quienes encajan con tus vacantes. Tómate tu tiempo con cada perfil.
          </NotaZorro>
          <ul className="flex flex-col gap-4">
            {perfiles.map((p) => (
              <li key={p.candidatoId}>
                <TarjetaRecorrido p={p} vacantes={vacantes} volver={volver} />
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
              <Link to={`?p=${pagina + 1}`} className={clasesBoton("principal")}>
                Ver más perfiles
              </Link>
            )}
          </div>
        </>
      )}
    </MarcoEmpresa>
  );
}
