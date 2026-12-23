import { Aviso, clasesBoton } from "@inarimex/ui";
import { data, Link, redirect } from "react-router";
import { servicioDeVacantes } from "../../../server/dominios/empresa";
import { datosDeFormulario, EntradaInvalida, verificarOrigen } from "../../../server/nucleo";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import { NotaZorro } from "../../features/vacantes/NotaZorro";
import { type ResumenVacante, TarjetaVacante } from "../../features/vacantes/TarjetaVacante";
import type { Route } from "./+types/vacantes";
import {
  empresaDeLaSesion,
  encabezadosPrivados,
  entrarComoEmpresa,
  errorConEncabezados,
  errorDeCarga,
  idDeVacante,
} from "./acceso.server";
import { resumirVacantes } from "./vacantes.server";

// Vacantes de la empresa (D-076), agrupadas, con el semáforo de vigencia (RF-21). Antes era el
// inicio; ahora el inicio dice qué sigue y aquí vive la lista completa.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Vacantes · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoEmpresa(request, env);
  const empresa = await empresaDeLaSesion(acceso, env);
  try {
    const vacantes = await servicioDeVacantes(acceso.sesion, env).listarMias(acceso.usuario.id);
    return data(
      {
        verificada: empresa.estadoVerificacion === "verificada",
        borrador: new URL(request.url).searchParams.get("borrador"),
        ...resumirVacantes(vacantes),
      },
      { headers: acceso.encabezados },
    );
  } catch (error) {
    errorDeCarga(error, acceso.encabezados);
  }
}

/** Borrar un borrador desde la lista (D-102); el diálogo ya pidió confirmar. */
export async function action({ request, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoEmpresa(request, env);
    encabezados = acceso.encabezados;
    const { intento, id } = datosDeFormulario(await request.formData());
    if (intento !== "borrar")
      throw new EntradaInvalida({ formulario: "No reconocemos esa acción" });
    await servicioDeVacantes(acceso.sesion, env).borrarBorrador(
      acceso.usuario.id,
      idDeVacante({ id: typeof id === "string" ? id : undefined }),
    );
    return redirect("/empresa/vacantes?borrador=borrado", { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

function Grupo({
  titulo,
  vacantes,
  borrables = false,
}: {
  titulo: string;
  vacantes: ResumenVacante[];
  borrables?: boolean;
}) {
  if (vacantes.length === 0) return null;
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold text-navy">
        {titulo} <span className="font-normal text-ink-muted tabular-nums">{vacantes.length}</span>
      </h2>
      <ul className="grid gap-3 lg:grid-cols-2">
        {vacantes.map((v) => (
          <li key={v.id}>
            <TarjetaVacante v={v} borrable={borrables} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function Vacantes({ loaderData, actionData }: Route.ComponentProps) {
  const { activas, borradores, cerradas, verificada, borrador } = loaderData;
  const sinVacantes = activas.length + borradores.length + cerradas.length === 0;
  return (
    <MarcoEmpresa
      titulo="Vacantes"
      ancho="amplio"
      accion={
        <Link to="/empresa/vacantes/nueva" className={clasesBoton("principal")}>
          {verificada ? "Publicar vacante" : "Preparar una vacante"}
        </Link>
      }
    >
      {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}
      {borrador === "borrado" && (
        <p className="text-ink-soft" role="status">
          Borré el borrador.
        </p>
      )}
      {borrador === "guardado" && (
        <Aviso tono="exito" titulo="Guardamos tu vacante como borrador">
          {verificada
            ? "Está en Borradores. Ábrela cuando quieras para publicarla."
            : "Está en Borradores. Podrás publicarla en cuanto verifiquemos tu empresa."}
        </Aviso>
      )}
      {sinVacantes && (
        <NotaZorro>
          Aún no tienes vacantes. Cuando publiques la primera, aquí verás cuántos días le quedan y
          quién se postuló.
        </NotaZorro>
      )}
      <Grupo titulo="Activas" vacantes={activas} />
      <Grupo titulo="Borradores" vacantes={borradores} borrables />
      {cerradas.length > 0 && (
        <details className="group flex flex-col gap-3">
          <summary className="flex min-h-11 cursor-pointer items-center text-lg font-semibold text-navy">
            Cerradas y vencidas{" "}
            <span className="ml-1 font-normal text-ink-muted tabular-nums">{cerradas.length}</span>
          </summary>
          <ul className="mt-3 grid gap-3 lg:grid-cols-2">
            {cerradas.map((v) => (
              <li key={v.id}>
                <TarjetaVacante v={v} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </MarcoEmpresa>
  );
}
