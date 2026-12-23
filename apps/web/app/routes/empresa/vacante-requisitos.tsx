import {
  EXPERIENCIAS,
  esquemaPreguntasDescarte,
  esquemaVacanteRequisitos,
  GRADOS,
} from "@inarimex/esquemas";
import { Aviso, Boton, Campo, Casilla } from "@inarimex/ui";
import { useState } from "react";
import { data, Form, redirect, useNavigation } from "react-router";
import { servicioDeVacantes } from "../../../server/dominios/empresa";
import { datosDeFormulario, validar, verificarOrigen } from "../../../server/nucleo";
import { Seleccion } from "../../features/cv/Seleccion";
import { Opciones } from "../../features/formularios/Opciones";
import { Seccion } from "../../features/formularios/Seccion";
import { useValidacion } from "../../features/formularios/useValidacion";
import { IconoRequisitos, IconoVideo } from "../../features/vacantes/iconos";
import { PasoVacante } from "../../features/vacantes/PasoVacante";
import { PreguntasDescarte } from "../../features/vacantes/PreguntasDescarte";
import { TarjetaEnVivo, useTarjetaEnVivo } from "../../features/vacantes/TarjetaEnVivo";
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

// RF-20, paso 3 · Requisitos: escolaridad, experiencia, habilidades, preguntas de descarte Sí/No
// (RF-102, con el filtro de palabras) y video opcional. Sin edad, sexo, estado civil ni
// apariencia (RN-19).

export function meta(_: Route.MetaArgs) {
  return [{ title: "Requisitos · Publicar vacante · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context, params }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const acceso = await entrarComoEmpresa(request, env);
  const empresa = await empresaDeLaSesion(acceso, env);
  try {
    const servicio = servicioDeVacantes(acceso.sesion, env);
    const id = idDeVacante(params);
    const v = await servicio.obtener(acceso.usuario.id, id);
    const preguntas = await servicio.preguntasDe(acceso.usuario.id, id);
    return data(
      {
        id: v.id,
        empresa: empresa.nombreComercial,
        sector: v.sector,
        preguntas,
        tarjeta: {
          titulo: v.titulo,
          sueldoMin: v.sueldoMin,
          sueldoMax: v.sueldoMax,
          turno: v.turno,
          municipio: v.municipio ?? empresa.municipio,
        },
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
    const plano = datosDeFormulario(await request.formData());
    const datos = validar(esquemaVacanteRequisitos, plano);
    const preguntas = validar(esquemaPreguntasDescarte, plano.preguntas);
    const servicio = servicioDeVacantes(acceso.sesion, env);
    await servicio.guardarRequisitos(acceso.usuario.id, id, datos);
    await servicio.guardarPreguntas(acceso.usuario.id, id, preguntas);
    return redirect(rutaPaso(id, "revisar"), { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export default function VacanteRequisitos({ loaderData, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state === "submitting";
  const { valores } = loaderData;
  const { campo, errores, formulario } = useValidacion(esquemaVacanteRequisitos, actionData);
  const vivo = useTarjetaEnVivo(loaderData.tarjeta);
  const [pideVideo, setPideVideo] = useState(valores.pideVideo);

  return (
    <PasoVacante
      empresa={loaderData.empresa}
      paso="requisitos"
      id={loaderData.id}
      descripcion="Solo lo indispensable: así te llegan más personas que sí cumplen."
    >
      <Form method="post" {...formulario} onInput={vivo.alEscribir} className="flex flex-col gap-6">
        {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}
        <Seccion Icono={IconoRequisitos} titulo="Estudios y experiencia">
          <Opciones
            leyenda="Experiencia mínima"
            nombre="experienciaMinMeses"
            opciones={EXPERIENCIAS.map((e) => ({
              valor: String(e),
              texto: NOMBRE_EXPERIENCIA[e] ?? "",
            }))}
            marcadas={[valores.experienciaMinMeses]}
            error={errores.experienciaMinMeses}
          />
          <Seleccion
            etiqueta="Escolaridad mínima"
            name="escolaridadMin"
            vacio="Sin requisito"
            defaultValue={valores.escolaridadMin}
            opciones={GRADOS.map((g) => ({ valor: g, texto: NOMBRE_GRADO[g] }))}
            error={errores.escolaridadMin}
          />
          <Campo
            {...campo("habilidades")}
            etiqueta="Habilidades (opcional)"
            placeholder={EJEMPLOS_VACANTE[loaderData.sector].habilidades}
            ayuda="Sepáralas con comas. Hasta 15."
            defaultValue={valores.habilidades}
          />
        </Seccion>

        <Seccion
          Icono={IconoRequisitos}
          titulo="Preguntas de descarte (opcional)"
          texto="Hasta 5 preguntas de Sí o No para filtrar quién puede hacer el trabajo."
        >
          <PreguntasDescarte iniciales={loaderData.preguntas} />
        </Seccion>

        <Seccion
          Icono={IconoVideo}
          titulo="Video de presentación"
          texto="Conoces cómo se expresa la persona antes de la entrevista."
        >
          <Casilla
            name="pideVideo"
            checked={pideVideo}
            onChange={(e) => setPideVideo(e.currentTarget.checked)}
            etiqueta="Pedir un video de hasta 1 minuto"
          />
          {pideVideo && (
            <Campo
              {...campo("preguntaVideo")}
              etiqueta="Pregunta que contestarán en el video"
              placeholder="Ej. ¿Por qué te interesa este puesto?"
              defaultValue={valores.preguntaVideo}
            />
          )}
        </Seccion>

        <TarjetaEnVivo empresa={loaderData.empresa} datos={vivo.datos} />
        <Boton type="submit" anchoCompleto cargando={enviando}>
          Guardar y revisar
        </Boton>
      </Form>
    </PasoVacante>
  );
}
