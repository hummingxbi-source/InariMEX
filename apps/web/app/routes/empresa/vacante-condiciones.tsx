import {
  CONTRATOS,
  camposSectorDe,
  esquemaVacanteCondiciones,
  JORNADAS,
  type Jornada,
  PRESTACIONES,
  SALARIO_MINIMO_MENSUAL,
  TURNOS,
} from "@inarimex/esquemas";
import { Aviso, Boton, Campo, Casilla } from "@inarimex/ui";
import { useState } from "react";
import { data, Form, redirect, useNavigation } from "react-router";
import { servicioDeVacantes } from "../../../server/dominios/empresa";
import { datosDeFormulario, validar, verificarOrigen } from "../../../server/nucleo";
import { Opciones } from "../../features/formularios/Opciones";
import { Seccion } from "../../features/formularios/Seccion";
import { useValidacion } from "../../features/formularios/useValidacion";
import { CamposSector } from "../../features/vacantes/CamposSector";
import {
  IconoCalendario,
  IconoDinero,
  IconoDocumento,
  IconoMaletin,
  IconoManana,
  IconoMixto,
  IconoNoche,
  IconoRegalo,
  IconoReloj,
  IconoTarde,
  IconoUbicacion,
} from "../../features/vacantes/iconos";
import { PasoVacante } from "../../features/vacantes/PasoVacante";
import { TarjetaEnVivo, useTarjetaEnVivo } from "../../features/vacantes/TarjetaEnVivo";
import {
  conComasDeMiles,
  DETALLE_CONTRATO,
  DETALLE_JORNADA,
  NOMBRE_CONTRATO,
  NOMBRE_JORNADA,
  NOMBRE_PRESTACION,
  NOMBRE_TURNO,
  rutaPaso,
} from "../../features/vacantes/textos";
import type { Route } from "./+types/vacante-condiciones";
import {
  empresaDeLaSesion,
  encabezadosPrivados,
  entrarComoEmpresa,
  errorConEncabezados,
  errorDeCarga,
  idDeVacante,
} from "./acceso.server";

// RF-20, paso 2 · Condiciones: sueldo (rango obligatorio), turno, horario, contrato, prestaciones y
// ubicación. La dirección es opcional; por defecto el candidato solo ve el municipio.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Condiciones · Publicar vacante · InariMex" }];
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
        // El formulario cambia según el sector de la vacante, no el de la empresa (RF-111).
        sector: v.sector,
        campos: v.camposSector,
        tarjeta: {
          titulo: v.titulo,
          sueldoMin: v.sueldoMin,
          sueldoMax: v.sueldoMax,
          turno: v.turno,
          municipio: v.municipio ?? empresa.municipio ?? "",
        },
        valores: {
          sueldoMin: conComasDeMiles(v.sueldoMin?.toString() ?? ""),
          sueldoMax: conComasDeMiles(v.sueldoMax?.toString() ?? ""),
          jornada: v.jornada,
          horasSemana: v.horasSemana?.toString() ?? "",
          turno: v.turno ?? "",
          horario: v.horario ?? "",
          contrato: v.contrato ?? "",
          prestaciones: v.prestaciones as string[],
          municipio: v.municipio ?? empresa.municipio ?? "",
          direccion: v.direccion ?? "",
          mostrarDireccion: v.mostrarDireccion,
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
    const formulario = await request.formData();
    const plano = datosDeFormulario(formulario);
    // Lo base primero, para rechazar una entrada inválida sin pegarle a la base.
    const datos = validar(esquemaVacanteCondiciones, {
      ...plano,
      prestaciones: formulario.getAll("prestaciones"),
    });
    const servicio = servicioDeVacantes(acceso.sesion, env);
    // El sector sale de la vacante (no del navegador): decide qué campos de sector se validan.
    const vacante = await servicio.obtener(acceso.usuario.id, id);
    const camposSector = validar(camposSectorDe(vacante.sector), plano);
    await servicio.guardarCondiciones(acceso.usuario.id, id, datos, camposSector);
    return redirect(rutaPaso(id, "requisitos"), { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

const ICONO_TURNO = {
  matutino: IconoManana,
  vespertino: IconoTarde,
  nocturno: IconoNoche,
  mixto: IconoMixto,
  fines_de_semana: IconoCalendario,
};

export default function VacanteCondiciones({ loaderData, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state === "submitting";
  const { valores } = loaderData;
  const { campo, errores, formulario } = useValidacion(esquemaVacanteCondiciones, actionData, {
    listas: ["prestaciones"],
  });
  const vivo = useTarjetaEnVivo(loaderData.tarjeta);
  // La jornada decide si pedimos las horas por semana y si avisamos del salario mínimo (RF-106).
  const [jornada, setJornada] = useState<Jornada>(valores.jornada);
  const pideHoras = jornada !== "tiempo_completo";
  // Mientras escribes el sueldo, se ponen las comas de miles (12,000). El servidor las quita.
  const ponerComas = (evento: React.FormEvent<HTMLInputElement>) => {
    evento.currentTarget.value = conComasDeMiles(evento.currentTarget.value);
  };

  return (
    <PasoVacante
      empresa={loaderData.empresa}
      paso="condiciones"
      id={loaderData.id}
      descripcion="Un sueldo claro atrae más postulaciones."
    >
      <Form method="post" {...formulario} onInput={vivo.alEscribir} className="flex flex-col gap-6">
        {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}
        <Seccion Icono={IconoMaletin} titulo="Jornada" texto="¿Cuánto tiempo trabajará la persona?">
          {/* Opciones usa radios nativos; aquí solo escuchamos para enseñar las horas y el aviso. */}
          <div
            onChange={(e) => {
              const t = e.target as HTMLInputElement;
              if (t.name === "jornada") setJornada(t.value as Jornada);
            }}
          >
            <Opciones
              leyenda="Tipo de jornada"
              nombre="jornada"
              opciones={JORNADAS.map((j) => ({
                valor: j,
                texto: NOMBRE_JORNADA[j],
                detalle: DETALLE_JORNADA[j],
              }))}
              marcadas={[valores.jornada]}
              error={errores.jornada}
            />
          </div>
          {pideHoras && (
            <Campo
              {...campo("horasSemana")}
              etiqueta="Horas por semana"
              inputMode="numeric"
              ayuda="Entre 1 y 72. Ayuda a la persona a saber cuánto tiempo le pedirás."
              placeholder="Ej. 20"
              defaultValue={valores.horasSemana}
            />
          )}
        </Seccion>

        <Seccion Icono={IconoDinero} titulo="Sueldo mensual" texto="Antes de impuestos, en pesos.">
          <div className="grid grid-cols-2 gap-4">
            <Campo
              {...campo("sueldoMin")}
              etiqueta="Desde"
              inputMode="numeric"
              placeholder="Ej. 12,000"
              onInput={ponerComas}
              defaultValue={valores.sueldoMin}
            />
            <Campo
              {...campo("sueldoMax")}
              etiqueta="Hasta"
              inputMode="numeric"
              placeholder="Ej. 15,000"
              onInput={ponerComas}
              defaultValue={valores.sueldoMax}
            />
          </div>
          {jornada === "tiempo_completo" && (
            <p className="text-sm text-ink-muted">
              De tiempo completo, por ley el mínimo es de $
              {SALARIO_MINIMO_MENSUAL.toLocaleString("es-MX")} al mes.
            </p>
          )}
        </Seccion>

        <Seccion Icono={IconoReloj} titulo="Horario">
          <Opciones
            leyenda="Turno"
            nombre="turno"
            opciones={TURNOS.map((t) => ({
              valor: t,
              texto: NOMBRE_TURNO[t],
              Icono: ICONO_TURNO[t],
            }))}
            marcadas={[valores.turno]}
            error={errores.turno}
          />
          <Campo
            {...campo("horario")}
            etiqueta="Días y horas (opcional)"
            placeholder="Ej. Lunes a viernes de 7:00 a 15:00"
            defaultValue={valores.horario}
          />
        </Seccion>

        <Seccion Icono={IconoDocumento} titulo="Contrato">
          <Opciones
            leyenda="Tipo de contrato"
            nombre="contrato"
            opciones={CONTRATOS.map((c) => ({
              valor: c,
              texto: NOMBRE_CONTRATO[c],
              detalle: DETALLE_CONTRATO[c],
            }))}
            marcadas={[valores.contrato]}
            error={errores.contrato}
          />
        </Seccion>

        <Seccion Icono={IconoRegalo} titulo="Prestaciones">
          <Opciones
            leyenda="Marca todas las que das"
            nombre="prestaciones"
            tipo="checkbox"
            opciones={PRESTACIONES.map((p) => ({ valor: p, texto: NOMBRE_PRESTACION[p] }))}
            marcadas={valores.prestaciones}
            error={errores.prestaciones ?? errores["prestaciones.0"]}
          />
        </Seccion>

        <Seccion Icono={IconoUbicacion} titulo="Dónde es el trabajo">
          <Campo
            {...campo("municipio")}
            etiqueta="Municipio o alcaldía"
            placeholder="Ej. Toluca"
            defaultValue={valores.municipio}
          />
          <Campo
            {...campo("direccion")}
            etiqueta="Dirección (opcional)"
            autoComplete="street-address"
            placeholder="Ej. Av. Ficticia 123, col. Centro"
            defaultValue={valores.direccion}
          />
          <Casilla
            name="mostrarDireccion"
            etiqueta={
              <>
                Mostrar la dirección a los candidatos
                <span className="block text-sm text-ink-muted">
                  Si no la marcas, solo verán el municipio.
                </span>
              </>
            }
            defaultChecked={valores.mostrarDireccion}
          />
        </Seccion>

        <CamposSector sector={loaderData.sector} campos={loaderData.campos} errores={errores} />

        <TarjetaEnVivo empresa={loaderData.empresa} datos={vivo.datos} />
        <Boton type="submit" anchoCompleto cargando={enviando}>
          Guardar y seguir
        </Boton>
      </Form>
    </PasoVacante>
  );
}
