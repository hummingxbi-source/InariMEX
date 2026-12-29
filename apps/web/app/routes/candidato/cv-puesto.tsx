import {
  camposSectorCvDe,
  DISPONIBILIDADES,
  esquemaCvPuesto,
  TRASLADOS,
  TURNOS,
} from "@inarimex/esquemas";
import { Aviso, Boton, Campo } from "@inarimex/ui";
import { useState } from "react";
import { data, Form, redirect, useNavigation } from "react-router";
import { calcularProgreso, servicioDeCv } from "../../../server/dominios/candidato";
import { datosDeFormulario, validar, verificarOrigen } from "../../../server/nucleo";
import { AvisoBorrador } from "../../features/cv/AvisoBorrador";
import { CamposSectorCv } from "../../features/cv/CamposSectorCv";
import { guardarConBorrador } from "../../features/cv/guardarConBorrador";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import { PasoCv, rutaSiguiente } from "../../features/cv/PasoCv";
import { Chips } from "../../features/cv/Seleccion";
import {
  conComasDeMiles,
  ejemplosDe,
  NOMBRE_DISPONIBILIDAD,
  NOMBRE_TURNO,
} from "../../features/cv/textos";
import { useBorrador } from "../../features/cv/useBorrador";
import type { Route } from "./+types/cv-puesto";
import {
  cuentaDelBorrador,
  cvDelCandidato,
  encabezadosPrivados,
  entrarComoCandidato,
  errorConEncabezados,
} from "./acceso.server";

// RF-10, paso 4 · Lo que buscas: sueldo, turno, disponibilidad, traslado, habilidades y resumen.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Lo que buscas · Mi CV · InariMex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const env = context.cloudflare.env;
  const { usuario, sesion, encabezados } = await entrarComoCandidato(request, env);
  const cv = await cvDelCandidato(request, env, { usuario, sesion, encabezados });
  return data(
    {
      cuenta: await cuentaDelBorrador({ usuario }),
      porcentaje: calcularProgreso(cv).porcentaje,
      pasosHechos: calcularProgreso(cv).pasos,
      sector: cv.sector,
      camposSector: cv.camposSector,
      tieneCedula: cv.formaciones.some((f) => f.cedula !== null),
      valores: {
        sueldoMin: conComasDeMiles(cv.sueldoMin?.toString() ?? ""),
        sueldoMax: conComasDeMiles(cv.sueldoMax?.toString() ?? ""),
        turnos: cv.turnos as string[],
        disponibilidad: cv.disponibilidad ?? "",
        trasladoMin: cv.trasladoMin?.toString() ?? "",
        habilidades: cv.habilidades.join(", "),
        idiomas: cv.idiomas.join(", "),
        resumen: cv.resumen ?? "",
      },
    },
    { headers: encabezados },
  );
}

export async function action({ request, context }: Route.ActionArgs) {
  const env = context.cloudflare.env;
  let encabezados: Headers | null = null;
  try {
    verificarOrigen(request);
    const acceso = await entrarComoCandidato(request, env);
    encabezados = acceso.encabezados;
    const formulario = await request.formData();
    const datos = validar(esquemaCvPuesto, {
      ...datosDeFormulario(formulario),
      turnos: formulario.getAll("turnos"),
    });
    const servicio = servicioDeCv(acceso.sesion, env);
    // El sector sale del CV guardado, no del formulario.
    const { sector } = await servicio.obtener(acceso.usuario.id);
    const camposSector = sector
      ? validar(camposSectorCvDe(sector), {
          ...datosDeFormulario(formulario),
          esquemaGuardia: formulario.getAll("esquemaGuardia"),
          area: formulario.getAll("area"),
          nivel: formulario.getAll("nivel"),
        })
      : null;
    await servicio.guardarPuesto(acceso.usuario.id, datos, camposSector);
    return redirect(rutaSiguiente("puesto"), { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export function clientAction({ request, serverAction }: Route.ClientActionArgs) {
  return guardarConBorrador(request, serverAction);
}

export default function CvPuesto({ loaderData, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state === "submitting";
  const { valores } = loaderData;
  const campos = actionData?.campos ?? {};
  const [resumen, setResumen] = useState(valores.resumen);
  const clave = `${loaderData.cuenta}:puesto`;
  const borrador = useBorrador(clave, actionData);
  const ejemplos = ejemplosDe(loaderData.sector);
  // Mientras escribes el sueldo, se ponen las comas de miles (9,000). El servidor las quita.
  const ponerComas = (evento: React.FormEvent<HTMLInputElement>) => {
    const campo = evento.currentTarget;
    campo.value = conComasDeMiles(campo.value);
  };

  return (
    <MarcoCandidato amplio>
      <PasoCv
        paso="puesto"
        porcentaje={loaderData.porcentaje}
        pasosHechos={loaderData.pasosHechos}
        descripcion="Con esto te muestro las vacantes que más te convienen."
      >
        <Form {...borrador.props} method="post" noValidate className="flex flex-col gap-6">
          {actionData?.error && <Aviso tono="error">{actionData.error}</Aviso>}
          <AvisoBorrador clave={clave} borrador={borrador} />

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-medium text-ink-soft">
              Sueldo que esperas al mes (opcional)
            </legend>
            <div className="grid grid-cols-2 gap-4">
              <Campo
                etiqueta="Desde"
                name="sueldoMin"
                inputMode="numeric"
                placeholder="Ej. 9,000"
                onInput={ponerComas}
                defaultValue={valores.sueldoMin}
                error={campos.sueldoMin}
              />
              <Campo
                etiqueta="Hasta"
                name="sueldoMax"
                inputMode="numeric"
                placeholder="Ej. 12,000"
                onInput={ponerComas}
                defaultValue={valores.sueldoMax}
                error={campos.sueldoMax}
              />
            </div>
          </fieldset>

          <Chips
            leyenda="Turnos en los que puedes trabajar"
            nombre="turnos"
            tipo="checkbox"
            opciones={TURNOS.map((t) => ({ valor: t, texto: NOMBRE_TURNO[t] }))}
            marcadas={valores.turnos}
            error={campos.turnos}
          />
          <Chips
            leyenda="¿Cuándo puedes empezar?"
            nombre="disponibilidad"
            tipo="radio"
            opciones={DISPONIBILIDADES.map((d) => ({ valor: d, texto: NOMBRE_DISPONIBILIDAD[d] }))}
            marcadas={[valores.disponibilidad]}
            error={campos.disponibilidad}
          />
          <Chips
            leyenda="Tiempo máximo de traslado"
            nombre="trasladoMin"
            tipo="radio"
            opciones={TRASLADOS.map((t) => ({ valor: String(t), texto: `${t} min` }))}
            marcadas={[valores.trasladoMin]}
            error={campos.trasladoMin}
          />

          {loaderData.sector && (
            <CamposSectorCv
              sector={loaderData.sector}
              campos={loaderData.camposSector}
              tieneCedula={loaderData.tieneCedula}
              errores={campos}
            />
          )}

          <Campo
            etiqueta="Habilidades (opcional)"
            name="habilidades"
            defaultValue={valores.habilidades}
            placeholder={ejemplos.habilidades}
            ayuda="Sepáralas con comas. Hasta 20."
            error={campos.habilidades}
          />
          <Campo
            etiqueta="Idiomas (opcional)"
            name="idiomas"
            defaultValue={valores.idiomas}
            placeholder="Ej. inglés básico"
            ayuda="Sepáralos con comas."
            error={campos.idiomas}
          />

          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-ink-soft">Sobre ti (opcional)</span>
            <textarea
              name="resumen"
              rows={4}
              maxLength={400}
              value={resumen}
              onChange={(evento) => setResumen(evento.currentTarget.value)}
              placeholder={ejemplos.resumen}
              aria-describedby="resumen-ayuda resumen-cuenta"
              className="rounded-campo border border-mist bg-paper-2 px-4 py-3 text-base text-navy placeholder:text-sky-600 placeholder:italic focus:border-navy focus:outline-none focus:ring-3 focus:ring-sky-200"
            />
            <span className="flex items-start justify-between gap-4 text-sm text-ink-muted">
              <span id="resumen-ayuda">
                No escribas aquí tu teléfono ni tu correo: las empresas leen este texto.
              </span>
              <span id="resumen-cuenta" className="tabular-nums">
                {resumen.length}/400
              </span>
            </span>
            {campos.resumen && (
              <span className="text-sm font-semibold text-orange-texto">{campos.resumen}</span>
            )}
          </label>

          <Boton type="submit" anchoCompleto cargando={enviando}>
            Guardar y seguir
          </Boton>
        </Form>
      </PasoCv>
    </MarcoCandidato>
  );
}
