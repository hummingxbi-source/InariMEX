import { esquemaAccionVacante } from "@inarimex/esquemas";
import { Aviso, Boton, clasesBoton, IconoRegresar, Tarjeta } from "@inarimex/ui";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import {
  diasRestantes,
  estadoVisible,
  semaforo,
  servicioDePostulantes,
  servicioDeVacantes,
} from "../../../server/dominios/empresa";
import { datosDeFormulario, validar, verificarOrigen } from "../../../server/nucleo";
import { InsigniaEstado, InsigniaVigencia } from "../../features/vacantes/Insignias";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import { NotaZorro } from "../../features/vacantes/NotaZorro";
import { rutaPaso } from "../../features/vacantes/textos";
import { VistaPreviaVacante } from "../../features/vacantes/VistaPreviaVacante";
import type { Route } from "./+types/vacante";
import {
  empresaDeLaSesion,
  encabezadosPrivados,
  entrarComoEmpresa,
  errorConEncabezados,
  errorDeCarga,
  idDeVacante,
} from "./acceso.server";

// Una vacante de la empresa: estado, vigencia (RF-21) y acciones de su ciclo de vida (RF-22):
// pausar, reactivar y cerrar. Los borradores se siguen llenando en sus pasos.
// Los postulantes se ven en su bandeja (RF-40, /empresa/vacantes/:id/postulantes).

export function meta({ data }: Route.MetaArgs) {
  return [{ title: `${data?.vacante.titulo ?? "Vacante"} · InariMex` }];
}

export const headers = encabezadosPrivados;

const MENSAJE_HECHO: Record<string, string> = {
  pausada: "Pausé la vacante. Los candidatos ya no la ven hasta que la reactives.",
  publicada: "La vacante está publicada otra vez.",
  cerrada: "Cerré la vacante. Ya no recibe postulaciones.",
};

export async function loader({ request, context, params }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoEmpresa(request, env);
  const empresa = await empresaDeLaSesion(acceso, env);
  try {
    const vacantes = servicioDeVacantes(acceso.sesion, env);
    const v = await vacantes.obtener(acceso.usuario.id, idDeVacante(params));
    if (v.estado === "borrador") {
      throw redirect(rutaPaso(v.id, "puesto"), { headers: acceso.encabezados });
    }
    const cambiosPorRevisar = await vacantes.tieneCambiosPorRevisar(v.id);
    const postulantes = (await servicioDePostulantes(acceso.sesion, env).contar([v.id]))[v.id] ?? 0;
    const ahora = new Date();
    const hecho = new URL(request.url).searchParams.get("hecho") ?? "";
    return data(
      {
        empresa: empresa.nombreComercial,
        hecho: MENSAJE_HECHO[hecho] ?? null,
        postulantes,
        cambiosPorRevisar,
        vacante: {
          id: v.id,
          titulo: v.titulo,
          estado: estadoVisible(v, ahora),
          semaforo: semaforo(v, ahora),
          dias: diasRestantes(v, ahora),
          venceEn: v.venceEn,
        },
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
    const estado = await servicioDeVacantes(acceso.sesion, env).cambiarEstado(
      acceso.usuario.id,
      id,
      accion,
    );
    return redirect(`/empresa/vacantes/${id}?hecho=${estado}`, { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

/** "jueves 8 de enero" en hora de la Ciudad de México. */
function fechaLarga(iso: string | null) {
  if (!iso) return "";
  return new Intl.DateTimeFormat("es-MX", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "America/Mexico_City",
  }).format(new Date(iso));
}

export default function Vacante({ loaderData, actionData }: Route.ComponentProps) {
  const navegacion = useNavigation();
  const enviando = (accion: string) =>
    navegacion.state === "submitting" && navegacion.formData?.get("accion") === accion;
  const { vacante: v, hecho } = loaderData;
  const puedeCerrar = ["en_revision", "publicada", "pausada"].includes(v.estado);

  return (
    <MarcoEmpresa empresa={loaderData.empresa}>
      <nav aria-label="Regresar">
        <Link
          to="/empresa"
          className="inline-flex min-h-11 items-center gap-1.5 text-sky-600 underline-offset-4 hover:underline"
        >
          <IconoRegresar tamano={18} />
          Mis vacantes
        </Link>
      </nav>

      <header className="flex flex-col gap-3">
        <h1 className="text-2xl font-semibold text-navy sm:text-3xl">{v.titulo}</h1>
        <div className="flex flex-wrap gap-2">
          <InsigniaEstado estado={v.estado} />
          {v.semaforo && <InsigniaVigencia semaforo={v.semaforo} dias={v.dias} />}
        </div>
        {(v.estado === "publicada" || v.estado === "pausada") && v.venceEn && (
          <p className="text-sm text-ink-muted">Vence el {fechaLarga(v.venceEn)}.</p>
        )}
      </header>

      {hecho && <Aviso tono="exito">{hecho}</Aviso>}
      {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}
      {v.estado === "en_revision" && (
        <Aviso tono="info" titulo="En revisión">
          El equipo de InariMex la revisa antes de publicarla. Te aviso por correo.
        </Aviso>
      )}
      {loaderData.cambiosPorRevisar && (
        <Aviso tono="info" titulo="Tus cambios están en revisión">
          Mientras los aprobamos, los candidatos siguen viendo la versión anterior.
        </Aviso>
      )}
      {v.estado === "vencida" && (
        <Aviso tono="atencion" titulo="Esta vacante venció">
          Ya no recibe postulaciones. Pronto podrás renovarla por 30 días más.
        </Aviso>
      )}

      <div className="flex flex-col gap-3">
        {v.estado === "pausada" ? (
          <Form method="post">
            <input type="hidden" name="accion" value="reactivar" />
            <Boton type="submit" anchoCompleto cargando={enviando("reactivar")}>
              Reactivar vacante
            </Boton>
          </Form>
        ) : (
          v.estado !== "cerrada" &&
          v.estado !== "vencida" && (
            <Link to={rutaPaso(v.id, "puesto")} className={clasesBoton("principal", true)}>
              Editar vacante
            </Link>
          )
        )}
        {v.estado === "publicada" && (
          <Form method="post">
            <input type="hidden" name="accion" value="pausar" />
            <Boton type="submit" variante="contorno" anchoCompleto cargando={enviando("pausar")}>
              Pausar
            </Boton>
          </Form>
        )}
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-navy">Postulantes</h2>
        {loaderData.postulantes > 0 ? (
          <Link
            to={`/empresa/vacantes/${v.id}/postulantes`}
            className="flex items-center justify-between gap-3 rounded-tarjeta border border-mist bg-paper-2 p-4 font-semibold text-navy transition-colors hover:border-sky-300"
          >
            {loaderData.postulantes === 1
              ? "1 persona se postuló"
              : `${loaderData.postulantes} personas se postularon`}
            <span className="text-sky-600">Ver postulantes →</span>
          </Link>
        ) : (
          <Tarjeta>
            <NotaZorro>
              Todavía nadie se postula. Aquí te mostraré a quienes lo hagan, con su CV, de quien más
              coincide a quien menos.
            </NotaZorro>
          </Tarjeta>
        )}
      </section>

      <details className="flex flex-col gap-3">
        <summary className="flex min-h-11 cursor-pointer items-center font-medium text-sky-600">
          Ver cómo la ve el candidato
        </summary>
        <div className="mt-3">
          <VistaPreviaVacante v={loaderData.vistaPrevia} />
        </div>
      </details>

      {puedeCerrar && (
        <details className="flex flex-col gap-3 border-t border-mist pt-4">
          <summary className="flex min-h-11 cursor-pointer items-center font-medium text-orange-texto">
            Cerrar vacante
          </summary>
          <Form method="post" className="mt-3 flex flex-col gap-3">
            <p className="text-ink-soft">
              Al cerrarla deja de recibir postulaciones y ya no se puede volver a abrir. Las
              personas que ya se postularon siguen en tu lista.
            </p>
            <input type="hidden" name="accion" value="cerrar" />
            <Boton type="submit" variante="secundario" cargando={enviando("cerrar")}>
              Sí, cerrar vacante
            </Boton>
          </Form>
        </details>
      )}
    </MarcoEmpresa>
  );
}
