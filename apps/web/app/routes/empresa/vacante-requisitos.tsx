import { EXPERIENCIAS, esquemaVacanteRequisitos, GRADOS } from "@inarimex/esquemas";
import { Aviso, Boton, Campo, Casilla } from "@inarimex/ui";
import { useState } from "react";
import { data, Form, redirect, useNavigation } from "react-router";
import { pasosCompletos, servicioDeVacantes } from "../../../server/dominios/empresa";
import { datosDeFormulario, validar, verificarOrigen } from "../../../server/nucleo";
import { Chips, Seleccion } from "../../features/cv/Seleccion";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import { PasoVacante } from "../../features/vacantes/PasoVacante";
import {
  EJEMPLOS_VACANTE,
  NOMBRE_EXPERIENCIA,
  NOMBRE_GRADO,
  rutaPaso,
} from "../../features/vacantes/textos";
import type { Route } from "./+types/vacante-requisitos";
import {
  empresaDeLaSesion,
  encabezadosPrivados,
  entrarComoEmpresa,
  errorConEncabezados,
  errorDeCarga,
  idDeVacante,
} from "./acceso.server";

// RF-20, paso 3 · Requisitos: escolaridad, experiencia, habilidades y video opcional con su
// pregunta. Sin edad, sexo, estado civil ni apariencia (RN-19).
// PENDIENTE (Juan Pablo): preguntas de descarte Sí/No (RN-15) cuando exista su tabla.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Requisitos · Publicar vacante · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context, params }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoEmpresa(request, env);
  const empresa = await empresaDeLaSesion(acceso, env);
  try {
    const v = await servicioDeVacantes(acceso.sesion, env).obtener(
      acceso.usuario.id,
      idDeVacante(params),
    );
    return data(
      {
        id: v.id,
        empresa: empresa.nombreComercial,
        sector: v.sector,
        completos: pasosCompletos(v),
        valores: {
          escolaridadMin: v.escolaridadMin ?? "",
          experienciaMinMeses: String(v.experienciaMinMeses),
          habilidades: v.habilidades.join(", "),
          pideVideo: v.pideVideo,
          preguntaVideo: v.preguntaVideo ?? "",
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
    const datos = validar(esquemaVacanteRequisitos, datosDeFormulario(await request.formData()));
    await servicioDeVacantes(acceso.sesion, env).guardarRequisitos(acceso.usuario.id, id, datos);
    return redirect(rutaPaso(id, "revisar"), { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export default function VacanteRequisitos({ loaderData, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state === "submitting";
  const { valores } = loaderData;
  const campos = actionData?.campos ?? {};
  const [pideVideo, setPideVideo] = useState(valores.pideVideo);

  return (
    <MarcoEmpresa empresa={loaderData.empresa}>
      <PasoVacante
        paso="requisitos"
        id={loaderData.id}
        completos={loaderData.completos}
        descripcion="Pide solo lo indispensable: así te llegan más personas que sí cumplen."
      >
        <Form method="post" noValidate className="flex flex-col gap-6">
          {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}

          <Seleccion
            etiqueta="Escolaridad mínima"
            name="escolaridadMin"
            vacio="Sin requisito"
            defaultValue={valores.escolaridadMin}
            opciones={GRADOS.map((g) => ({ valor: g, texto: NOMBRE_GRADO[g] }))}
            error={campos.escolaridadMin}
          />
          <Chips
            leyenda="Experiencia mínima"
            nombre="experienciaMinMeses"
            tipo="radio"
            opciones={EXPERIENCIAS.map((e) => ({
              valor: String(e),
              texto: NOMBRE_EXPERIENCIA[e] ?? "",
            }))}
            marcadas={[valores.experienciaMinMeses]}
            error={campos.experienciaMinMeses}
          />
          <Campo
            etiqueta="Habilidades (opcional)"
            name="habilidades"
            placeholder={EJEMPLOS_VACANTE[loaderData.sector].habilidades}
            ayuda="Sepáralas con comas. Hasta 15."
            defaultValue={valores.habilidades}
            error={campos.habilidades}
          />

          <fieldset className="flex flex-col gap-3 border-t border-mist pt-6">
            <legend className="sr-only">Video de presentación</legend>
            <Casilla
              name="pideVideo"
              checked={pideVideo}
              onChange={(e) => setPideVideo(e.currentTarget.checked)}
              etiqueta={
                <>
                  Pedir un video de hasta 1 minuto
                  <span className="block text-sm text-ink-muted">
                    Conoces cómo se expresa la persona antes de la entrevista.
                  </span>
                </>
              }
            />
            {pideVideo && (
              <Campo
                etiqueta="Pregunta que contestarán en el video"
                name="preguntaVideo"
                placeholder="Ej. ¿Por qué te interesa este puesto?"
                defaultValue={valores.preguntaVideo}
                error={campos.preguntaVideo}
              />
            )}
          </fieldset>

          <Boton type="submit" anchoCompleto cargando={enviando}>
            Guardar y revisar
          </Boton>
        </Form>
      </PasoVacante>
    </MarcoEmpresa>
  );
}
