import {
  camposValidos,
  DISPONIBILIDADES,
  esquemaCvPuesto,
  esquemaCvPuestoBase,
  TRASLADOS,
  TURNOS,
} from "@inarimex/esquemas";
import { Aviso, Boton, Campo } from "@inarimex/ui";
import { useState } from "react";
import { data, Form, redirect, useNavigation } from "react-router";
import { calcularProgreso, servicioDeCv } from "../../../server/dominios/candidato";
import { datosDeFormulario, validar, verificarOrigen } from "../../../server/nucleo";
import { EstadoBorrador } from "../../features/cv/EstadoBorrador";
import { MarcoCandidato } from "../../features/cv/MarcoCandidato";
import { PasoCv, rutaSiguiente } from "../../features/cv/PasoCv";
import { Chips } from "../../features/cv/Seleccion";
import { NOMBRE_DISPONIBILIDAD, NOMBRE_TURNO } from "../../features/cv/textos";
import { useBorrador } from "../../features/cv/useBorrador";
import type { Route } from "./+types/cv-puesto";
import {
  claveDeBorrador,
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
  const cv = await servicioDeCv(sesion, env).obtener(usuario.id);
  return data(
    {
      porcentaje: calcularProgreso(cv).porcentaje,
      claveBorrador: await claveDeBorrador(usuario.id, "puesto"),
      valores: {
        sueldoMin: cv.sueldoMin?.toString() ?? "",
        sueldoMax: cv.sueldoMax?.toString() ?? "",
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
    const entrada = { ...datosDeFormulario(formulario), turnos: formulario.getAll("turnos") };
    const servicio = servicioDeCv(acceso.sesion, env);
    if (formulario.get("intencion") === "autoguardar") {
      // RF-10: al salir de cada campo se guardan solo los campos válidos.
      await servicio.guardarPuestoParcial(
        acceso.usuario.id,
        camposValidos(esquemaCvPuestoBase, entrada),
      );
      return data({ ok: true as const }, { headers: encabezados });
    }
    const datos = validar(esquemaCvPuesto, entrada);
    await servicio.guardarPuesto(acceso.usuario.id, datos);
    return redirect(rutaSiguiente("puesto"), { headers: encabezados });
  } catch (error) {
    return errorConEncabezados(error, encabezados);
  }
}

export default function CvPuesto({ loaderData, actionData }: Route.ComponentProps) {
  const enviando = useNavigation().state === "submitting";
  const { valores } = loaderData;
  const campos = (actionData && "campos" in actionData && actionData.campos) || {};
  const error = actionData && "error" in actionData ? actionData.error : undefined;
  const [largoResumen, setLargoResumen] = useState(valores.resumen.length);
  const borrador = useBorrador({
    clave: loaderData.claveBorrador,
    modo: "autoguardar",
    alRestaurar: (form) => {
      const resumen = form.elements.namedItem("resumen");
      if (resumen instanceof HTMLTextAreaElement) setLargoResumen(resumen.value.length);
    },
  });

  return (
    <MarcoCandidato>
      <PasoCv
        paso="puesto"
        porcentaje={loaderData.porcentaje}
        descripcion="Con esto te mostramos las vacantes que más te convienen."
      >
        <Form method="post" noValidate className="flex flex-col gap-6" {...borrador.props}>
          {error && <Aviso tono="error">{error}</Aviso>}

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-medium text-ink-soft">
              Sueldo que esperas al mes (opcional)
            </legend>
            <div className="grid grid-cols-2 gap-4">
              <Campo
                etiqueta="Desde"
                name="sueldoMin"
                inputMode="numeric"
                placeholder="$9,000"
                defaultValue={valores.sueldoMin}
                error={campos.sueldoMin}
              />
              <Campo
                etiqueta="Hasta"
                name="sueldoMax"
                inputMode="numeric"
                placeholder="$12,000"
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

          <Campo
            etiqueta="Habilidades (opcional)"
            name="habilidades"
            defaultValue={valores.habilidades}
            placeholder="Curaciones, toma de signos vitales"
            ayuda="Sepáralas con comas. Hasta 20."
            error={campos.habilidades}
          />
          <Campo
            etiqueta="Idiomas (opcional)"
            name="idiomas"
            defaultValue={valores.idiomas}
            placeholder="Inglés básico"
            ayuda="Sepáralos con comas."
            error={campos.idiomas}
          />

          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-ink-soft">Sobre ti (opcional)</span>
            <textarea
              name="resumen"
              rows={4}
              maxLength={400}
              defaultValue={valores.resumen}
              onChange={(evento) => setLargoResumen(evento.currentTarget.value.length)}
              placeholder="Por ejemplo: Enfermera con 3 años en urgencias. Me gusta el trato con pacientes y trabajo bien en equipo."
              aria-describedby="resumen-cuenta"
              className="rounded-campo border border-mist bg-paper-2 px-4 py-3 text-base text-navy placeholder:text-ink-muted focus:border-navy focus:outline-none focus:ring-3 focus:ring-sky-200"
            />
            <span id="resumen-cuenta" className="self-end text-sm text-ink-muted tabular-nums">
              {largoResumen}/400
            </span>
            {campos.resumen && <span className="text-sm text-no-cumple">{campos.resumen}</span>}
          </label>

          <div className="flex flex-col gap-2">
            <EstadoBorrador estado={borrador.estado} />
            <Boton type="submit" anchoCompleto cargando={enviando}>
              Guardar y seguir
            </Boton>
          </div>
        </Form>
      </PasoCv>
    </MarcoCandidato>
  );
}
