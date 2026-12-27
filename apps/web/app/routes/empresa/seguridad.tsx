import { esquemaResponderReporte } from "@inarimex/esquemas";
import { Aviso, Boton, Tarjeta } from "@inarimex/ui";
import { data, Form, redirect, useNavigation } from "react-router";
import { NIVEL_REPORTE, servicioDeReportes } from "../../../server/dominios/empresa";
import { datosDeFormulario, validar, verificarOrigen } from "../../../server/nucleo";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import { NotaZorro } from "../../features/vacantes/NotaZorro";
import type { Route } from "./+types/seguridad";
import {
  empresaDeLaSesion,
  encabezadosPrivados,
  entrarComoEmpresa,
  errorConEncabezados,
  errorDeCarga,
} from "./acceso.server";

// Fase 4 · Seguridad (EMPRESA-CIERRE 3.3, D-096): la empresa ve el motivo de una pausa por reporte,
// sin saber quién la reportó, y responde con evidencia. Quién resuelve el reporte es Luis (C).

export function meta(_: Route.MetaArgs) {
  return [{ title: "Seguridad · InariMex" }];
}

export const headers = encabezadosPrivados;

const FECHA = new Intl.DateTimeFormat("es-MX", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "America/Mexico_City",
});

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoEmpresa(request, env);
  const empresa = await empresaDeLaSesion(acceso, env);
  try {
    const reportes = await servicioDeReportes(acceso.sesion, env).listar();
    return data(
      {
        empresa: empresa.nombreComercial,
        respondido: new URL(request.url).searchParams.get("respuesta") === "enviada",
        reportes: reportes.map((r) => ({
          id: r.id,
          nivel: NIVEL_REPORTE[r.nivel],
          esPeligro: r.nivel === "peligro",
          motivo: r.motivo,
          afectado: r.afectado,
          afecta: r.afecta === "vacante" ? "Vacante" : "Sucursal",
          cuando: r.ocurrioEn
            ? FECHA.format(new Date(r.ocurrioEn))
            : FECHA.format(new Date(r.creadoEn)),
          respondido: r.respondido,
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
    const { reporteId, texto } = validar(
      esquemaResponderReporte,
      datosDeFormulario(await request.formData()),
    );
    await servicioDeReportes(acceso.sesion, env).responder(reporteId, texto);
    return redirect("/empresa/seguridad?respuesta=enviada", { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export default function Seguridad({ loaderData, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state === "submitting";
  const { reportes, respondido } = loaderData;
  return (
    <MarcoEmpresa
      empresa={loaderData.empresa}
      titulo="Seguridad"
      detalle="Si una vacante o una sucursal se pausa por un reporte, aquí ves el motivo y respondes."
      regresar={{ a: "/empresa", texto: "Inicio" }}
    >
      {respondido && (
        <p className="text-ink-soft" role="status">
          Mandé tu respuesta al equipo de InariMex.
        </p>
      )}
      {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}

      {reportes.length === 0 ? (
        <NotaZorro>
          Todo en orden: no hay vacantes ni sucursales pausadas por un reporte. Si algo se pausa, te
          aviso por correo y aquí te explico por qué.
        </NotaZorro>
      ) : (
        <ul className="flex flex-col gap-4">
          {reportes.map((r) => (
            <li key={r.id}>
              <Tarjeta>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={
                      r.esPeligro
                        ? "rounded-full bg-orange-100 px-2.5 py-0.5 text-sm font-medium text-orange-700"
                        : "rounded-full bg-sky-100 px-2.5 py-0.5 text-sm font-medium text-navy"
                    }
                  >
                    {r.nivel}
                  </span>
                  <span className="text-sm text-ink-muted">
                    {r.afecta}: {r.afectado} · {r.cuando}
                  </span>
                </div>
                <p className="mt-2 font-semibold text-navy">{r.motivo}</p>
                <p className="mt-1 text-sm text-ink-soft">
                  Un candidato reportó esto. No sabemos ni te decimos quién fue. Si crees que es un
                  error, cuéntanos qué pasó y aporta lo que ayude a aclararlo.
                </p>
                {r.respondido ? (
                  <p className="mt-3 text-sm font-medium text-navy">
                    Ya enviaste tu respuesta. El equipo de InariMex la revisa.
                  </p>
                ) : (
                  <Form method="post" className="mt-3 flex flex-col gap-3">
                    <input type="hidden" name="reporteId" value={r.id} />
                    <label className="flex flex-col gap-1.5">
                      <span className="font-medium text-navy">Tu respuesta</span>
                      <textarea
                        name="texto"
                        rows={4}
                        maxLength={2000}
                        required
                        placeholder="Cuéntanos qué pasó y aporta evidencia (por ejemplo, el domicilio real de la entrevista)."
                        className="rounded-campo border border-mist bg-paper-2 px-3 py-2 text-navy focus-visible:outline-3 focus-visible:outline-sky-500"
                      />
                    </label>
                    <Boton type="submit" cargando={enviando} className="self-start">
                      Enviar respuesta
                    </Boton>
                  </Form>
                )}
              </Tarjeta>
            </li>
          ))}
        </ul>
      )}
    </MarcoEmpresa>
  );
}
