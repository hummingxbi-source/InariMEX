import { esquemaReporte } from "@inarimex/esquemas";
import { Aviso, Boton, Campo } from "@inarimex/ui";
import { data, Form, redirect, useNavigation } from "react-router";
import {
  MAXIMO_EVIDENCIAS,
  MENSAJES_REPORTES,
  servicioDeReportes,
  TAMANO_MAXIMO_EVIDENCIA,
} from "../../../server/dominios/plataforma";
import {
  datosDeFormulario,
  EntradaInvalida,
  NoEncontrado,
  validar,
  verificarOrigen,
} from "../../../server/nucleo";
import { MarcoCuenta } from "../../features/cuenta/MarcoCuenta";
import { AreaTexto } from "../../features/formularios/AreaTexto";
import { Fotos } from "../../features/reportes/Fotos";
import { Motivos } from "../../features/reportes/Motivos";
import { encabezadosPrivados, idDeRuta } from "../admin/acceso.server";
import { entrarAMiCuenta, errorDeCuenta, siYaNoHayCuenta } from "../cuenta/acceso.server";
import type { Route } from "./+types/reportar";

// RF-82 y RF-100 · Un candidato reporta una vacante (/reportar/vacante/:id) y una empresa a quien se
// postuló (/reportar/postulacion/:id). Las pantallas de A y B solo ponen el enlace.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Reportar · InariMex" }, { name: "robots", content: "noindex" }];
}

export const headers = encabezadosPrivados;

function queReporta(params: { tipo?: string; id?: string }) {
  const tipos = { vacante: "vacante", postulacion: "candidato" } as const;
  if (params.tipo !== "vacante" && params.tipo !== "postulacion") throw new NoEncontrado();
  return { tipo: tipos[params.tipo], id: idDeRuta(params) };
}

/** Lee el formulario, pero corta antes si anuncia pesar más de lo que se acepta. */
async function leerFormulario(request: Request) {
  const largo = Number(request.headers.get("Content-Length") ?? "0");
  if (largo > MAXIMO_EVIDENCIAS * TAMANO_MAXIMO_EVIDENCIA + 64 * 1024) {
    throw new EntradaInvalida({ fotos: MENSAJES_REPORTES.peso });
  }
  const formulario = await request.formData();
  const elegidas = formulario
    .getAll("fotos")
    .filter((f): f is File => f instanceof File && f.size > 0);
  if (elegidas.some((f) => f.size > TAMANO_MAXIMO_EVIDENCIA)) {
    throw new EntradaInvalida({ fotos: MENSAJES_REPORTES.peso });
  }
  const fotos = await Promise.all(elegidas.map(async (f) => new Uint8Array(await f.arrayBuffer())));
  return { datos: validar(esquemaReporte, datosDeFormulario(formulario)), fotos };
}

/** 404 con la cookie renovada. */
const noExiste = (encabezados: Headers) => data(null, { status: 404, headers: encabezados });

export async function loader({ request, context, params }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { sesion, encabezados } = await entrarAMiCuenta(request, env);
  try {
    const { tipo, id } = queReporta(params);
    const opciones = await servicioDeReportes(sesion, env).opciones(tipo, id);
    const rol = sesion.rol === "empresa" ? ("empresa" as const) : ("candidato" as const);
    const sinFotos = new URL(request.url).searchParams.has("sin-fotos");
    return data({ rol, sinFotos, ...opciones }, { headers: encabezados });
  } catch (error) {
    siYaNoHayCuenta(error, request);
    if (error instanceof NoEncontrado) throw noExiste(encabezados);
    throw error;
  }
}

export async function action({ request, context, params }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  const { sesion, encabezados } = await entrarAMiCuenta(request, env);
  let destino = new URL(request.url).pathname;
  try {
    verificarOrigen(request);
    const { tipo, id } = queReporta(params);
    const { datos, fotos } = await leerFormulario(request);
    const r = await servicioDeReportes(sesion, env).reportar(tipo, id, datos, fotos);
    if (!r.fotosGuardadas) destino += "?sin-fotos";
  } catch (error) {
    if (error instanceof NoEncontrado) throw noExiste(encabezados);
    return errorDeCuenta(error, request, encabezados);
  }
  // La misma página: como ya hay un reporte abierto, dice que lo recibimos.
  return redirect(destino, { headers: encabezados });
}

function Ayuda() {
  return (
    <p className="text-ink-soft">
      {"Si estás en peligro ahora, llama al "}
      <a href="tel:911" className="font-semibold text-sky-600 underline underline-offset-4">
        911
      </a>
      {". Línea Nacional contra la Trata: "}
      <a href="tel:8005533000" className="font-semibold text-sky-600 underline underline-offset-4">
        800 5533 000
      </a>
      .
    </p>
  );
}

export default function Reportar({ loaderData, actionData }: Route.ComponentProps) {
  const { rol, sinFotos, titulo, empresa, persona, yaReportado, motivos } = loaderData;
  const enviando = useNavigation().state !== "idle";
  const deCandidato = rol === "candidato";

  if (yaReportado) {
    return (
      <MarcoCuenta rol={rol} titulo="Recibimos tu reporte">
        <p className="text-lg text-ink-soft">
          {`Lo va a revisar una persona de InariMex. ${deCandidato ? "A la empresa" : "Al candidato"} no le decimos quién lo hizo.`}
        </p>
        {sinFotos && (
          <Aviso tono="info">
            No pudimos guardar tus fotos. No te preocupes: tu reporte sí llegó y lo vamos a revisar.
          </Aviso>
        )}
        {deCandidato && <Ayuda />}
      </MarcoCuenta>
    );
  }

  const campos = actionData?.campos ?? {};
  return (
    <MarcoCuenta rol={rol} titulo={deCandidato ? "Reportar vacante" : "Reportar perfil"}>
      <div className="flex flex-col gap-2">
        <p className="text-lg text-navy">
          {persona ? `${persona} · ${titulo}` : `${titulo} · ${empresa}`}
        </p>
        <p className="text-ink-soft">
          {`Lo revisa una persona de InariMex. ${deCandidato ? "A la empresa" : "Al candidato"} no le decimos quién lo hizo.`}
        </p>
        {deCandidato && <Ayuda />}
      </div>
      <Form method="post" encType="multipart/form-data" noValidate className="flex flex-col gap-6">
        {actionData?.error && Object.keys(campos).every((c) => c === "formulario") && (
          <Aviso tono="error">{actionData.error}</Aviso>
        )}
        <Motivos motivos={motivos} error={campos.motivo} />
        <AreaTexto
          etiqueta="Cuéntanos qué pasó"
          ayuda="Con tus palabras. No necesitas pruebas."
          name="relato"
          rows={5}
          maximo={1500}
          error={campos.relato}
        />
        <Campo
          etiqueta="¿Cuándo pasó? (opcional)"
          name="ocurrio"
          type="date"
          error={campos.ocurrio}
        />
        <Fotos error={campos.fotos} />
        <Boton type="submit" anchoCompleto cargando={enviando}>
          Enviar reporte
        </Boton>
      </Form>
    </MarcoCuenta>
  );
}
