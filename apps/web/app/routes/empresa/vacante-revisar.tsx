import { esquemaAccionVacante } from "@inarimex/esquemas";
import { Aviso, Boton, clasesBoton } from "@inarimex/ui";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { pasosCompletos, servicioDeVacantes } from "../../../server/dominios/empresa";
import { datosDeFormulario, validar, verificarOrigen } from "../../../server/nucleo";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import { PasoVacante } from "../../features/vacantes/PasoVacante";
import { NOMBRE_ESTADO, PASOS_PUBLICAR, rutaPaso } from "../../features/vacantes/textos";
import { VistaPreviaVacante } from "../../features/vacantes/VistaPreviaVacante";
import type { Route } from "./+types/vacante-revisar";
import {
  empresaDeLaSesion,
  encabezadosPrivados,
  entrarComoEmpresa,
  errorConEncabezados,
  errorDeCarga,
  idDeVacante,
} from "./acceso.server";

// RF-20, paso 4 · Revisar y publicar, con la vista previa de cómo la verá el candidato.
// Si la vacante ya estaba publicada, solo confirma que los cambios se guardaron.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Revisar y publicar · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context, params }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoEmpresa(request, env);
  const empresa = await empresaDeLaSesion(acceso, env);
  try {
    const vacantes = servicioDeVacantes(acceso.sesion, env);
    const v = await vacantes.obtener(acceso.usuario.id, idDeVacante(params));
    const completos = pasosCompletos(v);
    return data(
      {
        id: v.id,
        estado: v.estado,
        completos,
        cambiosPorRevisar: await vacantes.tieneCambiosPorRevisar(v.id),
        faltan: PASOS_PUBLICAR.filter((p) => p.clave !== "revisar" && !completos[p.clave]).map(
          (p) => ({ clave: p.clave, titulo: p.titulo }),
        ),
        empresa: empresa.nombreComercial,
        vistaPrevia: {
          empresa: empresa.nombreComercial,
          titulo: v.titulo,
          sector: v.sector,
          area: v.area,
          plazas: v.plazas,
          descripcion: v.descripcion,
          sueldoMin: v.sueldoMin,
          sueldoMax: v.sueldoMax,
          turno: v.turno,
          horario: v.horario,
          contrato: v.contrato,
          prestaciones: v.prestaciones,
          municipio: v.municipio,
          direccion: v.direccion,
          mostrarDireccion: v.mostrarDireccion,
          escolaridadMin: v.escolaridadMin,
          experienciaMinMeses: v.experienciaMinMeses,
          habilidades: v.habilidades,
          pideVideo: v.pideVideo,
          preguntaVideo: v.preguntaVideo,
        },
      },
      { headers: acceso.encabezados },
    );
  } catch (error) {
    errorDeCarga(error, acceso.encabezados);
  }
}

export async function action({ request, context, params }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoEmpresa(request, env);
    encabezados = acceso.encabezados;
    const id = idDeVacante(params);
    const { accion } = validar(esquemaAccionVacante, datosDeFormulario(await request.formData()));
    if (accion !== "publicar") throw redirect(`/empresa`, { headers: encabezados });
    await servicioDeVacantes(acceso.sesion, env).cambiarEstado(acceso.usuario.id, id, "publicar");
    return redirect(`/empresa/vacantes/${id}/publicada`, { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export default function VacanteRevisar({ loaderData, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state === "submitting";
  const { id, estado, faltan } = loaderData;
  const esBorrador = estado === "borrador";

  return (
    <MarcoEmpresa empresa={loaderData.empresa}>
      <PasoVacante
        paso="revisar"
        id={id}
        completos={loaderData.completos}
        descripcion={
          esBorrador
            ? "Así la verán los candidatos. Revísala antes de publicar."
            : loaderData.cambiosPorRevisar
              ? "Recibimos tus cambios. Mientras los aprobamos, los candidatos siguen viendo esta versión."
              : `Esta vacante está ${NOMBRE_ESTADO[estado].toLowerCase()}. Tus cambios ya se guardaron.`
        }
      >
        {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}
        {faltan.length > 0 && (
          <Aviso tono="atencion" titulo="Falta información para publicar">
            <ul className="mt-1 flex flex-col gap-1">
              {faltan.map((p) => (
                <li key={p.clave}>
                  <Link to={rutaPaso(id, p.clave)} className="font-semibold underline">
                    Completar {p.titulo.toLowerCase()}
                  </Link>
                </li>
              ))}
            </ul>
          </Aviso>
        )}

        <VistaPreviaVacante v={loaderData.vistaPrevia} />

        <nav aria-label="Editar la vacante" className="flex flex-wrap gap-x-5 gap-y-1">
          {PASOS_PUBLICAR.filter((p) => p.clave !== "revisar").map((p) => (
            <Link
              key={p.clave}
              to={rutaPaso(id, p.clave)}
              className="inline-flex min-h-11 items-center text-sky-600 underline-offset-4 hover:underline"
            >
              Editar {p.titulo.toLowerCase()}
            </Link>
          ))}
        </nav>

        {esBorrador ? (
          <Form method="post" className="flex flex-col gap-3">
            <input type="hidden" name="accion" value="publicar" />
            <Boton type="submit" anchoCompleto cargando={enviando} disabled={faltan.length > 0}>
              Publicar vacante
            </Boton>
            <p className="text-center text-sm text-ink-muted">
              Estará visible 30 días. Puedes pausarla o cerrarla cuando quieras.
            </p>
          </Form>
        ) : (
          <Link to="/empresa" className={clasesBoton("principal", true)}>
            Volver a mis vacantes
          </Link>
        )}
      </PasoVacante>
    </MarcoEmpresa>
  );
}
