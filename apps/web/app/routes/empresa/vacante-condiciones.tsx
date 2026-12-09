import { CONTRATOS, esquemaVacanteCondiciones, PRESTACIONES, TURNOS } from "@inarimex/esquemas";
import { Aviso, Boton, Campo, Casilla } from "@inarimex/ui";
import { data, Form, redirect, useNavigation } from "react-router";
import { pasosCompletos, servicioDeVacantes } from "../../../server/dominios/empresa";
import { datosDeFormulario, validar, verificarOrigen } from "../../../server/nucleo";
import { Chips } from "../../features/cv/Seleccion";
import { MarcoEmpresa } from "../../features/vacantes/MarcoEmpresa";
import { PasoVacante } from "../../features/vacantes/PasoVacante";
import {
  conComasDeMiles,
  NOMBRE_CONTRATO,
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
        completos: pasosCompletos(v),
        valores: {
          sueldoMin: conComasDeMiles(v.sueldoMin?.toString() ?? ""),
          sueldoMax: conComasDeMiles(v.sueldoMax?.toString() ?? ""),
          turno: v.turno ?? "",
          horario: v.horario ?? "",
          contrato: v.contrato ?? "",
          prestaciones: v.prestaciones as string[],
          municipio: v.municipio ?? empresa.municipio,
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
    const datos = validar(esquemaVacanteCondiciones, {
      ...datosDeFormulario(formulario),
      prestaciones: formulario.getAll("prestaciones"),
    });
    await servicioDeVacantes(acceso.sesion, env).guardarCondiciones(acceso.usuario.id, id, datos);
    return redirect(rutaPaso(id, "requisitos"), { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export default function VacanteCondiciones({ loaderData, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state === "submitting";
  const { valores } = loaderData;
  const campos = actionData?.campos ?? {};
  // Mientras escribes el sueldo, se ponen las comas de miles (12,000). El servidor las quita.
  const ponerComas = (evento: React.FormEvent<HTMLInputElement>) => {
    evento.currentTarget.value = conComasDeMiles(evento.currentTarget.value);
  };

  return (
    <MarcoEmpresa empresa={loaderData.empresa}>
      <PasoVacante
        paso="condiciones"
        id={loaderData.id}
        completos={loaderData.completos}
        descripcion="Un sueldo claro atrae más postulaciones."
      >
        <Form method="post" noValidate className="flex flex-col gap-6">
          {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-medium text-ink-soft">Sueldo mensual</legend>
            <div className="grid grid-cols-2 gap-4">
              <Campo
                etiqueta="Desde"
                name="sueldoMin"
                inputMode="numeric"
                placeholder="Ej. 12,000"
                onInput={ponerComas}
                defaultValue={valores.sueldoMin}
                error={campos.sueldoMin}
              />
              <Campo
                etiqueta="Hasta"
                name="sueldoMax"
                inputMode="numeric"
                placeholder="Ej. 15,000"
                onInput={ponerComas}
                defaultValue={valores.sueldoMax}
                error={campos.sueldoMax}
              />
            </div>
          </fieldset>

          <Chips
            leyenda="Turno"
            nombre="turno"
            tipo="radio"
            opciones={TURNOS.map((t) => ({ valor: t, texto: NOMBRE_TURNO[t] }))}
            marcadas={[valores.turno]}
            error={campos.turno}
          />
          <Campo
            etiqueta="Días y horario (opcional)"
            name="horario"
            placeholder="Ej. Lunes a viernes de 7:00 a 15:00"
            defaultValue={valores.horario}
            error={campos.horario}
          />
          <Chips
            leyenda="Tipo de contrato"
            nombre="contrato"
            tipo="radio"
            opciones={CONTRATOS.map((c) => ({ valor: c, texto: NOMBRE_CONTRATO[c] }))}
            marcadas={[valores.contrato]}
            error={campos.contrato}
          />
          <Chips
            leyenda="Prestaciones (opcional)"
            nombre="prestaciones"
            tipo="checkbox"
            opciones={PRESTACIONES.map((p) => ({ valor: p, texto: NOMBRE_PRESTACION[p] }))}
            marcadas={valores.prestaciones}
            error={campos.prestaciones ?? campos["prestaciones.0"]}
          />

          <fieldset className="flex flex-col gap-4">
            <legend className="mb-1 text-sm font-medium text-ink-soft">Dónde es el trabajo</legend>
            <Campo
              etiqueta="Municipio o alcaldía"
              name="municipio"
              placeholder="Ej. Toluca"
              defaultValue={valores.municipio}
              error={campos.municipio}
            />
            <Campo
              etiqueta="Dirección (opcional)"
              name="direccion"
              autoComplete="street-address"
              placeholder="Ej. Av. Ficticia 123, col. Centro"
              defaultValue={valores.direccion}
              error={campos.direccion}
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
          </fieldset>

          <Boton type="submit" anchoCompleto cargando={enviando}>
            Guardar y seguir
          </Boton>
        </Form>
      </PasoVacante>
    </MarcoEmpresa>
  );
}
